package vn.chamtrang.wallet;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;
@Service
public class PaymentService {
 public record CoinPackage(String id,long amountVnd,long coins,String label){}
 public static final List<CoinPackage> PACKAGES=List.of(new CoinPackage("xu-10",10000,10,"Khởi đầu"),new CoinPackage("xu-30",30000,30,"Đọc thảnh thơi"),new CoinPackage("xu-50",50000,50,"Thêm nhiều câu chuyện"),new CoinPackage("xu-100",100000,100,"Tủ truyện của bạn"),new CoinPackage("xu-200",200000,200,"Khám phá dài lâu"),new CoinPackage("xu-500",500000,500,"Hành trình mới"));
 private final JdbcTemplate db;private final WalletService wallets;private final boolean demo;private final String secret;private final SepayService sepay;private final CoinLots lots;
 public PaymentService(JdbcTemplate db,WalletService wallets,@Value("${app.demo}")boolean demo,@Value("${app.payment-secret}")String secret,SepayService sepay,CoinLots lots){this.db=db;this.wallets=wallets;this.demo=demo;this.secret=secret;this.sepay=sepay;this.lots=lots;}
 public boolean demo(){return demo&&sepay.mockAllowed();}
 public String mode(){return sepay.requested()?(sepay.ready()?"SEPAY":"DISABLED"):demo()?"MOCK":"DISABLED";}
 public Map<String,Object> get(UUID user,UUID id){return order(db.queryForList("SELECT * FROM topup_orders WHERE id=? AND user_id=?",id,user).stream().findFirst().orElseThrow(Problem::missing));}
 @Transactional public Map<String,Object> create(UUID user,String pack,String key){
  if(mode().equals("DISABLED"))throw new Problem(503,"PAYMENT_UNAVAILABLE","Thanh toán chưa được cấu hình đầy đủ.");wallets.lock(user);
  if(key==null||key.length()<8||key.length()>100)throw Problem.bad("Thiếu mã yêu cầu nạp xu.");
  var old=db.queryForList("SELECT * FROM topup_orders WHERE user_id=? AND idempotency_key=?",user,key);
  if(!old.isEmpty()){if(!old.getFirst().get("package_id").equals(pack))throw new Problem(409,"IDEMPOTENCY_CONFLICT","Mã yêu cầu đã dùng cho gói nạp khác.");return order(old.getFirst());}
  var p=PACKAGES.stream().filter(x->x.id().equals(pack)).findFirst().orElseThrow(()->Problem.bad("Gói nạp không hợp lệ."));if(sepay.requested())return sepay.create(user,p,key);UUID id=UUID.randomUUID();db.update("INSERT INTO topup_orders(id,user_id,package_id,amount_vnd,coins,status,idempotency_key) VALUES(?,?,?,?,?,'PENDING',?)",id,user,pack,p.amountVnd(),p.coins(),key);return Map.of("id",id,"amountVnd",p.amountVnd(),"coins",p.coins(),"status","PENDING","mock",true);
 }
 private Map<String,Object> order(Map<String,Object> o){if("SEPAY".equals(o.get("provider")))return sepay.order(o);return Map.of("id",o.get("id"),"amountVnd",o.get("amount_vnd"),"coins",o.get("coins"),"status",o.get("status"),"mock",true);}
 public String sign(UUID id,long amount){try{Mac m=Mac.getInstance("HmacSHA256");m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));return HexFormat.of().formatHex(m.doFinal((id+"|"+amount+"|SUCCESS").getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 @Transactional public Map<String,Object> simulate(UUID user,UUID id){if(!demo())throw Problem.missing();var order=db.queryForList("SELECT * FROM topup_orders WHERE id=? AND user_id=?",id,user).stream().findFirst().orElseThrow(Problem::missing);return confirm(id,((Number)order.get("amount_vnd")).longValue(),sign(id,((Number)order.get("amount_vnd")).longValue()));}
 @Transactional public Map<String,Object> confirm(UUID id,long amount,String signature){
  if(!demo())throw Problem.missing();if(signature==null||!MessageDigest.isEqual(sign(id,amount).getBytes(StandardCharsets.UTF_8),signature.getBytes(StandardCharsets.UTF_8)))throw new Problem(403,"INVALID_SIGNATURE","Chữ ký xác nhận không hợp lệ.");
  var o=db.queryForList("SELECT * FROM topup_orders WHERE id=? FOR UPDATE",id).stream().findFirst().orElseThrow(Problem::missing);if(!"MOCK".equals(o.get("provider")))throw Problem.bad("Đơn này không phải giao dịch thử nghiệm.");UUID user=(UUID)o.get("user_id");long before=wallets.lock(user);
  if(((Number)o.get("amount_vnd")).longValue()!=amount)throw Problem.bad("Số tiền xác nhận không khớp.");
  if(o.get("status").equals("CREDITED"))return Map.of("status","CREDITED","balance",before,"duplicate",true);
  long coins=((Number)o.get("coins")).longValue();lots.mint(user,id,coins,"DEMO");wallets.post(user,before,coins,"TOPUP","topup:"+id,"Nạp thử "+coins+" xu · "+amount+"đ");db.update("UPDATE topup_orders SET status='CREDITED' WHERE id=?",id);
  return Map.of("status","CREDITED","balance",before+coins,"duplicate",false);
 }
}
