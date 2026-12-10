package vn.chamtrang.wallet;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import vn.chamtrang.common.Problem;
/** All mutations must be called within the caller's DB transaction. */
@Service public class EarningsService {
 private final JdbcTemplate db;private final boolean demo;
 public EarningsService(JdbcTemplate db,@Value("${app.demo}")boolean demo){this.db=db;this.demo=demo;}
 public String environment(){return demo?"DEMO":"LIVE";}
 public Map<String,Object> lock(UUID author,String env){
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,author);
  if(db.queryForObject("SELECT COUNT(*) FROM author_wallets WHERE user_id=? AND environment=?",Integer.class,author,env)==0)db.update("INSERT INTO author_wallets(user_id,environment) VALUES(?,?)",author,env);
  return db.queryForMap("SELECT * FROM author_wallets WHERE user_id=? AND environment=? FOR UPDATE",author,env);
 }
 public void accrue(UUID unlock,UUID author,UUID chapter,long coins,boolean cashBacked){
  // No migration of historical demo unlocks into cash income.
  String env=!demo&&cashBacked?"LIVE":"DEMO";lock(author,env);
  long gross=Math.multiplyExact(coins,1000),share=gross*7/10,platform=gross-share;
  db.update("INSERT INTO author_earnings(id,unlock_id,author_id,chapter_id,environment,coins_spent,coin_value_vnd,gross_vnd,author_rate_bp,platform_rate_bp,author_vnd,platform_vnd) VALUES(?,?,?,?,?,?,1000,?,7000,3000,?,?)",UUID.randomUUID(),unlock,author,chapter,env,coins,gross,share,platform);
  db.update("UPDATE author_wallets SET available_vnd=available_vnd+?,version=version+1 WHERE user_id=? AND environment=?",share,author,env);
  journal(author,env,"ACCRUAL","unlock:"+unlock,null,new String[]{"system:gross","author:available","platform:revenue"},new long[]{-gross,share,platform});
 }
 public void journal(UUID author,String env,String kind,String ref,UUID actor,String[] accounts,long[] amounts){
  long sum=0;for(long a:amounts)sum=Math.addExact(sum,a);if(sum!=0)throw new IllegalStateException("Unbalanced VND journal");
  UUID tx=UUID.randomUUID();db.update("INSERT INTO earning_ledger_transactions(id,author_id,environment,kind,reference_key,actor_id) VALUES(?,?,?,?,?,?)",tx,author,env,kind,ref,actor);
  for(int i=0;i<accounts.length;i++)if(amounts[i]!=0)db.update("INSERT INTO earning_ledger_entries(id,transaction_id,account_key,signed_amount_vnd) VALUES(?,?,?,?)",UUID.randomUUID(),tx,env+":"+author+":"+accounts[i],amounts[i]);
 }
 public static long number(Map<String,Object> r,String key){return ((Number)r.get(key)).longValue();}
 public void reserve(UUID author,String env,UUID request,long amount){
  long remaining=amount;
  var rows=db.queryForList("SELECT * FROM author_earnings WHERE author_id=? AND environment=? ORDER BY created_at,id FOR UPDATE",author,env);
  for(var e:rows){long used=db.queryForObject("SELECT COALESCE(SUM(amount_vnd),0) FROM withdrawal_allocations WHERE earning_id=? AND status IN ('RESERVED','PAID')",Long.class,e.get("id"));long take=Math.min(remaining,number(e,"author_vnd")-used);if(take>0){db.update("INSERT INTO withdrawal_allocations(withdrawal_id,earning_id,amount_vnd,status) VALUES(?,?,?,'RESERVED')",request,e.get("id"),take);remaining-=take;}if(remaining==0)break;}
  if(remaining!=0)throw new Problem(409,"EARNINGS_MISMATCH","Thu nhập cần được đối soát trước khi rút.");
  db.update("UPDATE author_wallets SET available_vnd=available_vnd-?,reserved_vnd=reserved_vnd+?,version=version+1 WHERE user_id=? AND environment=?",amount,amount,author,env);
  journal(author,env,"RESERVE","reserve:"+request,author,new String[]{"author:available","author:reserved"},new long[]{-amount,amount});
 }
}
