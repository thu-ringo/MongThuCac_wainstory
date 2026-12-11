package vn.chamtrang.wallet;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import vn.chamtrang.common.Problem;

/** Caller holds the reader wallet lock and an encompassing transaction. */
@Service public class CoinLots {
 private final JdbcTemplate db;
 public CoinLots(JdbcTemplate db){this.db=db;}
 public void mint(UUID user,UUID order,long coins,String environment){db.update("INSERT INTO coin_lots(id,user_id,topup_order_id,environment,issued_coins,remaining_coins) VALUES(?,?,?,?,?,?)",UUID.randomUUID(),user,order,environment,coins,coins);}
 public void spend(UUID user,UUID unlock,long coins,String environment){
  long remaining=coins;for(var row:db.queryForList("SELECT id,remaining_coins FROM coin_lots WHERE user_id=? AND environment=? AND remaining_coins>0 ORDER BY created_at,id FOR UPDATE",user,environment)){
   long take=Math.min(remaining,((Number)row.get("remaining_coins")).longValue());if(take>0){db.update("UPDATE coin_lots SET remaining_coins=remaining_coins-? WHERE id=?",take,row.get("id"));db.update("INSERT INTO coin_lot_spends(unlock_id,lot_id,coins) VALUES(?,?,?)",unlock,row.get("id"),take);remaining-=take;}if(remaining==0)break;
  }
  if(remaining>0&&environment.equals("LIVE"))throw new Problem(409,"COIN_PROVENANCE_MISMATCH","Nguồn xu cần được đối soát trước khi sử dụng.");
 }
 public long restore(UUID unlock){long restored=0;for(var row:db.queryForList("SELECT lot_id,coins FROM coin_lot_spends WHERE unlock_id=? AND returned=FALSE ORDER BY lot_id FOR UPDATE",unlock)){db.update("UPDATE coin_lots SET remaining_coins=remaining_coins+? WHERE id=?",row.get("coins"),row.get("lot_id"));restored+=((Number)row.get("coins")).longValue();}db.update("UPDATE coin_lot_spends SET returned=TRUE WHERE unlock_id=?",unlock);return restored;}
}
