package vn.chamtrang.wallet;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import jakarta.servlet.http.HttpServletRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.identity.*;
import vn.chamtrang.common.Problem;

@Service public class TransactionAuthorization {
 private static final Map<String,Set<String>> FIELDS=Map.ofEntries(
  Map.entry("PAYMENT_PROPOSE",Set.of("transactionId","orderId","evidenceId","reason")),Map.entry("PAYMENT_DECIDE",Set.of("id","version","approve","reason")),
  Map.entry("BANK_ADD",Set.of("bankCode","holderName","accountNumber")),Map.entry("WITHDRAW_REQUEST",Set.of("bankAccountId","amountVnd","idempotencyKey")),
  Map.entry("WITHDRAW_CANCEL",Set.of("id","version")),Map.entry("BANK_VERIFY",Set.of("id")),Map.entry("BANK_REVEAL",Set.of("id")),
  Map.entry("WITHDRAW_ACTION",Set.of("id","version","action","reason")),Map.entry("EVIDENCE_UPLOAD",Set.of("checksum")),
  Map.entry("PAYOUT_CONFIRM",Set.of("id","version","reference","amountVnd","evidenceId")),Map.entry("PAYOUT_FAILED",Set.of("id","version","reference","amountVnd","evidenceId","reason")),
  Map.entry("FINANCE_GRANT",Set.of("id","permissions")),
  Map.entry("REFUND_REQUEST",Set.of("topupOrderId","bankAccountId","coins","reason","idempotencyKey")),Map.entry("REFUND_CANCEL",Set.of("id","version")),Map.entry("REFUND_ACTION",Set.of("id","version","action","reason")),Map.entry("REFUND_RECONCILE",Set.of("id","version","reference","amountVnd","evidenceId","failed","reason")),Map.entry("CHAPTER_REFUND",Set.of("id","reason")));
 private final JdbcTemplate db;private final SecurityTokens tokens;private final TotpService mfa;private final SecurityRateLimiter limits;private final FinanceAccess access;private final ObjectMapper json;
 public TransactionAuthorization(JdbcTemplate db,SecurityTokens tokens,TotpService mfa,SecurityRateLimiter limits,FinanceAccess access,ObjectMapper json){this.db=db;this.tokens=tokens;this.mfa=mfa;this.limits=limits;this.access=access;this.json=json;}
 public static Map<String,String> data(Object... pairs){var out=new TreeMap<String,String>();for(int i=0;i<pairs.length;i+=2)out.put(pairs[i].toString(),pairs[i+1]==null?"":pairs[i+1].toString());return out;}
 private String context(String intent,Map<String,String> data){if(intent==null||data==null||!FIELDS.containsKey(intent)||!data.keySet().equals(FIELDS.get(intent))||data.values().stream().anyMatch(v->v==null||v.length()>4000))throw Problem.bad("Nội dung xác nhận giao dịch không hợp lệ.");try{return tokens.mac("transaction-context",intent+":"+json.writeValueAsString(new TreeMap<>(data)));}catch(com.fasterxml.jackson.core.JsonProcessingException e){throw new IllegalStateException(e);}}
 private UUID uuid(Map<String,String> data,String field){try{return UUID.fromString(data.get(field));}catch(Exception ex){throw Problem.bad("Định danh giao dịch không hợp lệ.");}}
 public Object preview(UUID user,String email,String intent,Map<String,String> data){
  context(intent,data);String role=db.queryForObject("SELECT role FROM app_users WHERE id=?",String.class,user);var detail=new ArrayList<String>();
  if(intent.startsWith("PAYMENT_")){if(!access.allowed(email,"RECONCILE")||intent.equals("PAYMENT_DECIDE")&&!access.allowed(email,"APPROVE"))throw forbidden();UUID order;if(intent.equals("PAYMENT_PROPOSE")){order=uuid(data,"orderId");detail.add("Đề xuất đối soát giao dịch SePay: "+data.get("transactionId"));}else{var proposal=db.queryForList("SELECT order_id,proposed_by FROM payment_credit_proposals WHERE id=?",uuid(data,"id")).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(proposal.get("proposed_by")))throw forbidden();order=(UUID)proposal.get("order_id");detail.add(data.get("approve").equals("true")?"Xác nhận cộng xu sau đối soát":"Từ chối đề xuất đối soát");}var o=db.queryForList("SELECT o.amount_vnd,o.coins,o.user_id,u.display_name FROM topup_orders o JOIN app_users u ON u.id=o.user_id WHERE o.id=?",order).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(o.get("user_id")))throw forbidden();detail.add(o.get("amount_vnd")+" VNĐ · "+o.get("coins")+" xu");detail.add("Người nhận xu: "+o.get("display_name"));detail.add("Đơn: "+order);return Map.of("intent",intent,"details",detail,"mfaEnabled",mfa.enabled(user));}
  if(intent.startsWith("REFUND_")||intent.equals("CHAPTER_REFUND"))return refundPreview(user,email,role,intent,data);
  if(Set.of("BANK_ADD","WITHDRAW_REQUEST","WITHDRAW_CANCEL").contains(intent)){
   if(!"USER".equals(role))throw forbidden();
   if(intent.equals("BANK_ADD")){String account=data.get("accountNumber");if(!account.matches("[0-9]{6,30}"))throw Problem.bad("Số tài khoản không hợp lệ.");detail.add(data.get("bankCode")+" · •••• "+account.substring(account.length()-4));detail.add(data.get("holderName"));}
   if(intent.equals("WITHDRAW_REQUEST")){var row=db.queryForList("SELECT bank_code,account_masked,holder_name FROM author_bank_accounts WHERE id=? AND author_id=?",uuid(data,"bankAccountId"),user).stream().findFirst().orElseThrow(Problem::missing);long amount;try{amount=Long.parseLong(data.get("amountVnd"));}catch(Exception ex){throw Problem.bad("Số tiền không hợp lệ.");}if(amount<50000||amount%1000!=0)throw Problem.bad("Rút tối thiểu 50.000đ theo số xu nguyên.");detail.add(amount+" VNĐ");detail.add(row.get("bank_code")+" · "+row.get("account_masked"));detail.add(row.get("holder_name").toString());}
   if(intent.equals("WITHDRAW_CANCEL")){var row=db.queryForList("SELECT amount_vnd FROM withdrawal_requests WHERE id=? AND author_id=?",uuid(data,"id"),user).stream().findFirst().orElseThrow(Problem::missing);detail.add("Hủy yêu cầu "+row.get("amount_vnd")+" VNĐ");}
  }else{
   String permission=switch(intent){case "BANK_VERIFY"->"VERIFY_BANK";case "BANK_REVEAL"->access.allowed(email,"VERIFY_BANK")?"VERIFY_BANK":"EXECUTE";case "WITHDRAW_ACTION"->Set.of("APPROVE","REJECT").contains(data.get("action"))?"APPROVE":"EXECUTE";case "PAYOUT_CONFIRM","PAYOUT_FAILED","EVIDENCE_UPLOAD"->"RECONCILE";default->"VIEW";};
   if(intent.equals("FINANCE_GRANT")){if(!access.owner(email))throw forbidden();detail.add("Cập nhật quyền: "+data.get("permissions"));detail.add("Tài khoản "+uuid(data,"id"));}
   else if(!access.allowed(email,permission))throw forbidden();
   if(Set.of("PAYOUT_CONFIRM","PAYOUT_FAILED","WITHDRAW_ACTION").contains(intent)){
    var row=db.queryForList("SELECT r.author_id,r.amount_vnd,b.bank_code,b.account_masked,b.holder_name FROM withdrawal_requests r JOIN author_bank_accounts b ON b.id=r.bank_account_id WHERE r.id=?",uuid(data,"id")).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(row.get("author_id")))throw forbidden();detail.add(row.get("amount_vnd")+" VNĐ");detail.add(row.get("bank_code")+" · "+row.get("account_masked"));detail.add(row.get("holder_name").toString());if(data.containsKey("action"))detail.add(data.get("action"));if(data.containsKey("reference"))detail.add("Mã ngân hàng: "+data.get("reference"));
   }
   if(Set.of("BANK_VERIFY","BANK_REVEAL").contains(intent)){var row=db.queryForList("SELECT author_id,bank_code,holder_name,account_masked FROM author_bank_accounts WHERE id=?",uuid(data,"id")).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(row.get("author_id")))throw forbidden();detail.add(row.get("bank_code")+" · "+row.get("account_masked"));detail.add(row.get("holder_name").toString());}
   if(intent.equals("EVIDENCE_UPLOAD")){if(!data.get("checksum").matches("[0-9a-f]{64}"))throw Problem.bad("Dấu kiểm tra chứng từ không hợp lệ.");detail.add("Tải chứng từ ngân hàng riêng tư");}
  }
  return Map.of("intent",intent,"details",detail,"mfaEnabled",mfa.enabled(user));
 }
 public Object issue(UUID user,String email,String intent,Map<String,String> data,String code,HttpServletRequest request){preview(user,email,intent,data);limits.take("mfa",user.toString(),8,900);mfa.verify(user,code);limits.clear("mfa",user.toString());return create(user,intent,data,request);}
 private Object create(UUID user,String intent,Map<String,String> data,HttpServletRequest request){
  String context=context(intent,data);long version=db.queryForObject("SELECT security_version FROM app_users WHERE id=?",Long.class,user);String token=tokens.token();UUID id=UUID.randomUUID();db.update("INSERT INTO transaction_authorizations(id,user_id,token_hash,intent,context_hash,session_hash,security_version,expires_at) VALUES(?,?,?,?,?,?,?,?)",id,user,tokens.mac("transaction-token",token),intent,context,tokens.mac("transaction-session",request.getSession().getId()),version,Timestamp.from(Instant.now().plusSeconds(180)));return Map.of("token",token,"expiresInSeconds",180);
 }
 @Transactional public void consume(UUID user,String intent,Map<String,String> data,HttpServletRequest request){
  String token=request.getHeader("X-Transaction-Authorization");if(token==null||token.length()>128)throw new Problem(403,"TRANSACTION_AUTH_REQUIRED","Hãy xác nhận giao dịch bằng mã xác thực hai bước.");
  var rows=db.queryForList("SELECT * FROM transaction_authorizations WHERE token_hash=? AND user_id=? FOR UPDATE",tokens.mac("transaction-token",token),user);if(rows.isEmpty())throw invalid();var row=rows.getFirst();
  Instant expiry=db.queryForObject("SELECT expires_at FROM transaction_authorizations WHERE id=?",java.time.OffsetDateTime.class,row.get("id")).toInstant();long version=db.queryForObject("SELECT security_version FROM app_users WHERE id=?",Long.class,user);
  if(row.get("consumed_at")!=null||!Instant.now().isBefore(expiry)||!intent.equals(row.get("intent"))||!tokens.matches(context(intent,data),row.get("context_hash").toString())||version!=((Number)row.get("security_version")).longValue()||request.getSession(false)==null||!tokens.matches(tokens.mac("transaction-session",request.getSession(false).getId()),row.get("session_hash").toString()))throw invalid();
  db.update("UPDATE transaction_authorizations SET consumed_at=CURRENT_TIMESTAMP WHERE id=?",row.get("id"));
 }
 private Object refundPreview(UUID user,String email,String role,String intent,Map<String,String> data){
  var details=new ArrayList<String>();
  if(Set.of("REFUND_REQUEST","REFUND_CANCEL").contains(intent)){
   if(!role.equals("USER"))throw forbidden();
   if(intent.equals("REFUND_REQUEST")){
    if(db.queryForObject("SELECT COUNT(*) FROM topup_orders WHERE id=? AND user_id=?",Integer.class,uuid(data,"topupOrderId"),user)!=1)throw Problem.missing();
    var bank=db.queryForList("SELECT bank_code,account_masked,holder_name FROM author_bank_accounts WHERE id=? AND author_id=?",uuid(data,"bankAccountId"),user).stream().findFirst().orElseThrow(Problem::missing);
    long coins;try{coins=Long.parseLong(data.get("coins"));}catch(Exception e){throw Problem.bad("Số xu không hợp lệ.");}if(coins<1||coins>1000000)throw Problem.bad("Số xu không hợp lệ.");details.add("Đề nghị hoàn "+coins+" xu = "+coins*1000+" VNĐ");details.add(bank.get("bank_code")+" · "+bank.get("account_masked"));details.add(bank.get("holder_name").toString());
   }else{var r=db.queryForList("SELECT amount_vnd FROM refund_requests WHERE id=? AND user_id=?",uuid(data,"id"),user).stream().findFirst().orElseThrow(Problem::missing);details.add("Hủy yêu cầu hoàn "+r.get("amount_vnd")+" VNĐ");}
  }else{
   String permission=intent.equals("REFUND_RECONCILE")||intent.equals("CHAPTER_REFUND")?"RECONCILE":Set.of("APPROVE","REJECT").contains(data.getOrDefault("action",""))?"APPROVE":"EXECUTE";
   if(!access.allowed(email,permission)||intent.equals("CHAPTER_REFUND")&&!access.allowed(email,"APPROVE"))throw forbidden();
   if(intent.equals("CHAPTER_REFUND")){var r=db.queryForList("SELECT x.user_id,x.price_paid,s.owner_id,s.title FROM chapter_unlocks x JOIN chapters c ON c.id=x.chapter_id JOIN stories s ON s.id=c.story_id WHERE x.id=?",uuid(data,"id")).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(r.get("user_id"))||user.equals(r.get("owner_id")))throw forbidden();details.add("Hoàn "+r.get("price_paid")+" xu mở chương · "+r.get("title"));details.add("Ghi bút toán bù doanh thu 70/30, thu hồi quyền đọc của giao dịch này");}
   else{var r=db.queryForList("SELECT r.user_id,r.amount_vnd,b.bank_code,b.account_masked,b.holder_name FROM refund_requests r JOIN author_bank_accounts b ON b.id=r.bank_account_id WHERE r.id=?",uuid(data,"id")).stream().findFirst().orElseThrow(Problem::missing);if(user.equals(r.get("user_id")))throw forbidden();details.add(r.get("amount_vnd")+" VNĐ");details.add(r.get("bank_code")+" · "+r.get("account_masked"));details.add(r.get("holder_name").toString());if(data.containsKey("action"))details.add(data.get("action"));if(data.containsKey("reference"))details.add("Mã ngân hàng: "+data.get("reference"));if(data.getOrDefault("failed","false").equals("true"))details.add("Xác nhận không có tiền chi sau tra soát");}
  }
  if(data.containsKey("reason"))details.add(data.get("reason"));return Map.of("intent",intent,"details",details,"mfaEnabled",mfa.enabled(user));
 }
 private Problem forbidden(){return new Problem(403,"FINANCE_PERMISSION_REQUIRED","Bạn chưa có quyền thực hiện nghiệp vụ này.");}
 private Problem invalid(){return new Problem(403,"TRANSACTION_AUTH_INVALID","Xác nhận đã hết hạn, đã dùng hoặc nội dung giao dịch thay đổi. Hãy xác nhận lại.");}
}
