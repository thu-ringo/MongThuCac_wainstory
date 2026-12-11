package vn.chamtrang.wallet;

import java.util.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.regex.Pattern;
import java.net.URLEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;
import vn.chamtrang.catalog.ContentCodec;

/** VietQR bank transfer, confirmed exclusively by an authenticated SePay webhook. */
@Service public class SepayService {
 private final JdbcTemplate db;private final WalletService wallets;private final String mode,key,account,bank,name;private final int ttl;private final CoinLots lots;private final vn.chamtrang.reading.UserNotifications notices;
 public SepayService(JdbcTemplate db,WalletService wallets,@Value("${app.payment-mode:MOCK}")String mode,@Value("${app.sepay.webhook-key:}")String key,@Value("${app.sepay.account:}")String account,@Value("${app.sepay.bank:}")String bank,@Value("${app.sepay.name:}")String name,@Value("${app.sepay.ttl-minutes:30}")int ttl,CoinLots lots,vn.chamtrang.reading.UserNotifications notices){this.db=db;this.lots=lots;this.notices=notices;this.wallets=wallets;this.mode=mode;this.key=key;this.account=account;this.bank=bank;this.name=name;this.ttl=Math.max(5,Math.min(60,ttl));}
 public boolean requested(){return "SEPAY".equalsIgnoreCase(mode);}
 public boolean ready(){return requested()&&key.length()>=32&&account.matches("[A-Za-z0-9]{5,19}")&&bank.matches("[A-Za-z0-9]{2,40}")&&!name.isBlank()&&name.length()<=120;}
 public boolean mockAllowed(){return "MOCK".equalsIgnoreCase(mode);}
 public Map<String,Object> create(UUID user,PaymentService.CoinPackage pack,String idem){
  if(!ready())throw new Problem(503,"PAYMENT_UNAVAILABLE","Thanh toán SePay chưa được cấu hình đầy đủ.");
  if(db.queryForObject("SELECT COUNT(*) FROM topup_orders WHERE user_id=? AND provider='SEPAY' AND created_at>?",Long.class,user,Timestamp.from(Instant.now().minusSeconds(3600)))>=20)throw new Problem(429,"RATE_LIMIT","Bạn đã tạo nhiều yêu cầu nạp. Vui lòng tiếp tục đơn đang có hoặc thử lại sau.");
  UUID id=UUID.randomUUID();String code="MTC"+id.toString().replace("-","").toUpperCase(Locale.ROOT);Instant expires=Instant.now().plusSeconds(ttl*60L);
  db.update("INSERT INTO topup_orders(id,user_id,package_id,amount_vnd,coins,status,idempotency_key,provider,transfer_code,expires_at,recipient_account,recipient_bank,recipient_name) VALUES(?,?,?,?,?,'PENDING',?,'SEPAY',?,?,?,?,?)",id,user,pack.id(),pack.amountVnd(),pack.coins(),idem,code,Timestamp.from(expires),account,bank,name);
  return order(db.queryForMap("SELECT * FROM topup_orders WHERE id=?",id));
 }
 public Map<String,Object> order(Map<String,Object> o){var out=new LinkedHashMap<String,Object>();out.put("id",o.get("id"));out.put("amountVnd",o.get("amount_vnd"));out.put("coins",o.get("coins"));String status=o.get("status").toString();Instant expires=((Timestamp)o.get("expires_at")).toInstant();if(status.equals("PENDING")&&Instant.now().isAfter(expires))status="EXPIRED";out.put("status",status);out.put("provider","SEPAY");out.put("mock",false);out.put("expiresAt",expires.toString());out.put("transferContent",o.get("transfer_code"));out.put("accountNumber",o.get("recipient_account"));out.put("bank",o.get("recipient_bank"));out.put("accountName",o.get("recipient_name"));out.put("qrUrl","https://vietqr.app/img?acc="+enc(o.get("recipient_account"))+"&bank="+enc(o.get("recipient_bank"))+"&amount="+o.get("amount_vnd")+"&des="+o.get("transfer_code")+"&template=compact&showinfo=true&holder="+enc(o.get("recipient_name")));return out;}
 private static String enc(Object s){return URLEncoder.encode(String.valueOf(s),StandardCharsets.UTF_8);}
 public record Webhook(long id,String accountNumber,String transferType,BigDecimal transferAmount,String content,String code,String referenceCode,String transactionDate){}
 @Transactional public Map<String,Object> receive(String auth,Webhook in){
  if(!ready())throw new Problem(503,"PAYMENT_UNAVAILABLE","SePay chưa được kích hoạt.");
  if(auth==null||!MessageDigest.isEqual(("Apikey "+key).getBytes(StandardCharsets.UTF_8),auth.getBytes(StandardCharsets.UTF_8)))throw new Problem(403,"INVALID_WEBHOOK_AUTH","Xác thực webhook không hợp lệ.");
  if(in.id()<=0||in.transferAmount()==null||in.accountNumber()==null||!account.equals(in.accountNumber().strip()))throw Problem.bad("Giao dịch hoặc tài khoản nhận không hợp lệ.");
  long amount;try{amount=in.transferAmount().longValueExact();}catch(ArithmeticException e){throw Problem.bad("Số tiền phải là số nguyên VND.");}if(amount<=0||amount>1_000_000_000L)throw Problem.bad("Số tiền giao dịch không hợp lệ.");
  String content=((in.code()==null?"":in.code())+" "+(in.content()==null?"":in.content())).toUpperCase(Locale.ROOT);if(content.length()>10000)throw Problem.bad("Nội dung giao dịch quá dài.");
  String fingerprint=ContentCodec.hash(in.id()+"|"+in.accountNumber()+"|"+in.transferType()+"|"+amount+"|"+content+"|"+in.transactionDate()+"|"+in.referenceCode());
  db.queryForObject("SELECT id FROM payment_webhook_locks WHERE id=? FOR UPDATE",Integer.class,Math.floorMod(Long.hashCode(in.id()),16));
  var old=db.queryForList("SELECT fingerprint,result FROM payment_webhook_receipts WHERE provider='SEPAY' AND transaction_id=?",String.valueOf(in.id()));
  if(!old.isEmpty()){if(!fingerprint.equals(old.getFirst().get("fingerprint")))throw new Problem(409,"WEBHOOK_CONFLICT","Mã giao dịch đã được xử lý với dữ liệu khác.");return Map.of("success",true,"duplicate",true);}
  String result="IGNORED",ref=in.referenceCode()==null||in.referenceCode().isBlank()?null:account+":"+in.referenceCode().strip();if(ref!=null&&ref.length()>180)throw Problem.bad("Mã tham chiếu không hợp lệ.");UUID orderId=null;
  if(ref!=null&&!db.queryForList("SELECT transaction_id FROM payment_webhook_receipts WHERE bank_reference=?",ref).isEmpty())return Map.of("success",true,"duplicate",true);
  if("in".equals(in.transferType())){
   var match=Pattern.compile("(?<![A-Z0-9])MTC[A-F0-9]{32}(?![A-Z0-9])").matcher(content);Set<String> codes=new HashSet<>();while(match.find())codes.add(match.group());
   if(codes.size()==1){var rows=db.queryForList("SELECT * FROM topup_orders WHERE transfer_code=? AND provider='SEPAY' FOR UPDATE",codes.iterator().next());
    if(!rows.isEmpty()){var o=rows.getFirst();orderId=(UUID)o.get("id");Instant when=null;try{when=LocalDateTime.parse(in.transactionDate(),DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant();}catch(Exception ignored){}
     if(o.get("status").equals("CREDITED"))result="ALREADY_CREDITED";
     else if(!o.get("status").equals("PENDING"))result="REVIEW_REQUIRED";
     else if(!Objects.equals(o.get("recipient_account"),in.accountNumber()))result="ACCOUNT_MISMATCH";
     else if(((Number)o.get("amount_vnd")).longValue()!=amount)result="AMOUNT_MISMATCH";
     else if(when==null||when.isAfter(Instant.now().plusSeconds(300))||when.isBefore(((Timestamp)o.get("created_at")).toInstant().minusSeconds(120)))result="INVALID_DATE";
     else if(when.isAfter(((Timestamp)o.get("expires_at")).toInstant()))result="LATE_PAYMENT";
     else {UUID user=(UUID)o.get("user_id");long before=wallets.lock(user),coins=((Number)o.get("coins")).longValue();lots.mint(user,orderId,coins,"LIVE");wallets.post(user,before,coins,"TOPUP","topup:"+orderId,"Nạp "+coins+" xu qua SePay · "+amount+"đ");db.update("UPDATE wallets SET cash_balance_coins=cash_balance_coins+? WHERE user_id=?",coins,user);db.update("UPDATE topup_orders SET status='CREDITED' WHERE id=?",orderId);result="CREDITED";}
     if(Set.of("ACCOUNT_MISMATCH","AMOUNT_MISMATCH","INVALID_DATE","LATE_PAYMENT").contains(result))db.update("UPDATE topup_orders SET status='REVIEW_REQUIRED' WHERE id=? AND status='PENDING'",orderId);
    }else result="UNMATCHED";
   }else result=codes.isEmpty()?"UNMATCHED":"AMBIGUOUS_CONTENT";
  }
  db.update("INSERT INTO payment_webhook_receipts(provider,transaction_id,fingerprint,order_id,amount_vnd,bank_reference,result) VALUES('SEPAY',?,?,?,?,?,?)",String.valueOf(in.id()),fingerprint,orderId,amount,ref,result);
  if(!Set.of("CREDITED","ALREADY_CREDITED","IGNORED").contains(result))for(UUID staff:db.queryForList("SELECT DISTINCT u.id FROM app_users u JOIN finance_permissions f ON f.user_id=u.id WHERE u.role='ADMIN' AND f.permission='RECONCILE' ORDER BY u.id LIMIT 100",UUID.class))notices.push(staff,"payment-exception:"+in.id(),"wallet","Có giao dịch nạp xu cần tra soát","Kiểm tra giao dịch trong hàng đợi đối soát.","/quan-tri/doi-soat");
  return Map.of("success",true,"result",result);
 }
}
