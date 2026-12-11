package vn.chamtrang.wallet;
import java.util.*;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.*;
@Service
public class WalletService {
 public record Ledger(UUID id,String kind,long delta,long balanceAfter,String description,String createdAt){}
 private final JdbcTemplate db;private final EarningsService earnings;private final CoinLots lots;
 public WalletService(JdbcTemplate db,EarningsService earnings,CoinLots lots){this.db=db;this.earnings=earnings;this.lots=lots;}
 public long balance(UUID user){return db.queryForObject("SELECT balance FROM wallets WHERE user_id=?",Long.class,user);}
 public long lock(UUID user){return db.queryForObject("SELECT balance FROM wallets WHERE user_id=? FOR UPDATE",Long.class,user);}
 public List<Ledger> ledger(UUID user){return db.query("SELECT * FROM ledger_transactions WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 100",(r,n)->new Ledger(Sql.uuid(r,"id"),r.getString("kind"),r.getLong("coin_delta"),r.getLong("balance_after"),r.getString("description"),Sql.time(r,"created_at")),user);}
 // Caller must hold wallet lock; all callers run in the same DB transaction.
 public UUID post(UUID user,long before,long delta,String kind,String ref,String description){
  long after=Math.addExact(before,delta);if(after<0)throw new Problem(409,"INSUFFICIENT_COINS","Ví chưa đủ xu. Hãy nạp thêm để mở khóa chương.");
  UUID tx=UUID.randomUUID();db.update("UPDATE wallets SET balance=?,cash_balance_coins=LEAST(cash_balance_coins,?) WHERE user_id=?",after,after,user);
  db.update("INSERT INTO ledger_transactions(id,user_id,kind,coin_delta,balance_after,reference_key,description) VALUES(?,?,?,?,?,?,?)",tx,user,kind,delta,after,ref,description);
  db.update("INSERT INTO ledger_entries(id,transaction_id,account_key,signed_amount) VALUES(?,?,?,?)",UUID.randomUUID(),tx,"user:"+user,delta);
  db.update("INSERT INTO ledger_entries(id,transaction_id,account_key,signed_amount) VALUES(?,?,?,?)",UUID.randomUUID(),tx,kind.equals("TOPUP")?"system:issuance":kind.startsWith("REFUND_")?"system:refund_reserved":"system:revenue",-delta);return tx;
 }
 @Transactional public Map<String,Object> unlock(UUID user,UUID chapter,int expectedPrice){
  long before=lock(user);var existing=db.queryForList("SELECT id,refunded_at FROM chapter_unlocks WHERE user_id=? AND chapter_id=?",user,chapter);if(!existing.isEmpty()){if(existing.getFirst().get("refunded_at")!=null)throw new Problem(409,"PURCHASE_REFUNDED","Giao dịch chương này đã được hoàn xu sau đối soát. Liên hệ hỗ trợ nếu cần mở lại.");return Map.of("unlocked",true,"balance",before,"alreadyOwned",true);}
  var c=db.queryForList("SELECT c.*,s.owner_id,s.title story_title,s.monetized,s.status story_status FROM chapters c JOIN stories s ON s.id=c.story_id WHERE c.id=? FOR UPDATE",chapter).stream().findFirst().orElseThrow(Problem::missing);
  if(!"PUBLISHED".equals(c.get("status"))||!"PUBLISHED".equals(c.get("story_status")))throw Problem.missing();
  if(user.equals(c.get("owner_id"))||((Number)c.get("sequence")).intValue()<=3||!"COIN".equals(c.get("policy")))return Map.of("unlocked",true,"balance",before,"alreadyOwned",true);
  int price=((Number)c.get("coin_price")).intValue();if(price!=expectedPrice)throw new Problem(409,"PRICE_CHANGED","Giá chương vừa thay đổi. Hãy xem lại giá trước khi mở khóa.");
  if(before<price)throw new Problem(409,"INSUFFICIENT_COINS","Ví chưa đủ xu để mở chương.");
  long cash=db.queryForObject("SELECT cash_balance_coins FROM wallets WHERE user_id=?",Long.class,user);
  boolean backed=cash>=price;
  if(earnings.environment().equals("LIVE")&&!backed)throw new Problem(409,"UNVERIFIED_COINS","Chương trả phí cần xu từ giao dịch ngân hàng đã xác nhận. Xu thử nghiệm không dùng trong môi trường thật.");
  if(earnings.environment().equals("DEMO")&&backed)throw new Problem(409,"ENVIRONMENT_MISMATCH","Không dùng xu giao dịch thật trong môi trường thử nghiệm.");
  if(!backed&&before-cash<price)throw new Problem(409,"MIXED_COIN_SOURCE","Số dư thử nghiệm và số dư thật không được gộp cho giao dịch này.");
  UUID tx=post(user,before,-price,"UNLOCK","unlock:"+user+":"+chapter,"Mở khóa: "+c.get("story_title")+" · "+c.get("title"));
  UUID unlock=UUID.randomUUID();db.update("INSERT INTO chapter_unlocks(id,user_id,chapter_id,ledger_transaction_id,price_paid) VALUES(?,?,?,?,?)",unlock,user,chapter,tx,price);
  if(backed)db.update("UPDATE wallets SET cash_balance_coins=? WHERE user_id=?",cash-price,user);
  lots.spend(user,unlock,price,backed?"LIVE":"DEMO");
  earnings.accrue(unlock,(UUID)c.get("owner_id"),chapter,price,backed);
  return Map.of("unlocked",true,"balance",before-price,"alreadyOwned",false);
 }
}
