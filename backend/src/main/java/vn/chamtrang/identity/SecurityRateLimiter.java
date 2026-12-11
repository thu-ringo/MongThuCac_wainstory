package vn.chamtrang.identity;
import java.time.*;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;
@Service public class SecurityRateLimiter {
 private final JdbcTemplate db;private final SecurityTokens tokens;
 public SecurityRateLimiter(JdbcTemplate db,SecurityTokens tokens){this.db=db;this.tokens=tokens;}
 @Transactional public void clear(String purpose,String key){String hash=tokens.mac(purpose,key);db.queryForObject("SELECT id FROM security_rate_locks WHERE id=? FOR UPDATE",Integer.class,Math.floorMod(hash.hashCode(),16));db.update("DELETE FROM login_limits WHERE key_hash=?",hash);}
 @Transactional public void take(String purpose,String key,int maximum,int seconds){
  String hash=tokens.mac(purpose,key);db.queryForObject("SELECT id FROM security_rate_locks WHERE id=? FOR UPDATE",Integer.class,Math.floorMod(hash.hashCode(),16));
  var rows=db.queryForList("SELECT attempts,window_start FROM login_limits WHERE key_hash=? FOR UPDATE",hash);Instant now=Instant.now();
  if(rows.isEmpty()){db.update("INSERT INTO login_limits(key_hash,window_start,attempts) VALUES(?,?,1)",hash,Timestamp.from(now));return;}
  Instant start=db.queryForObject("SELECT window_start FROM login_limits WHERE key_hash=?",OffsetDateTime.class,hash).toInstant();
  if(start.isBefore(now.minusSeconds(seconds))){db.update("UPDATE login_limits SET attempts=1,window_start=? WHERE key_hash=?",Timestamp.from(now),hash);return;}
  if(((Number)rows.getFirst().get("attempts")).intValue()>=maximum)throw new Problem(429,"SECURITY_RATE_LIMIT","Bạn đã thử quá nhiều lần. Vui lòng chờ rồi thử lại.");
  db.update("UPDATE login_limits SET attempts=attempts+1 WHERE key_hash=?",hash);
 }
}
