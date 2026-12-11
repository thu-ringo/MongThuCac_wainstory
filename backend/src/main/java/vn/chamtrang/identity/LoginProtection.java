package vn.chamtrang.identity;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.ContentCodec;
import vn.chamtrang.common.Problem;
@Service
public class LoginProtection {
 private final JdbcTemplate db;private final String secret;
 public LoginProtection(JdbcTemplate db,@Value("${app.otp-secret}")String secret){this.db=db;this.secret=secret;}
 private String key(String email,String ip){return ContentCodec.hash(secret+":"+email.strip().toLowerCase(Locale.ROOT)+":"+ip);}
 @Transactional public void reserve(String email,String ip){
  String key=key(email,ip);db.queryForObject("SELECT id FROM security_rate_locks WHERE id=? FOR UPDATE",Integer.class,Math.floorMod(key.hashCode(),16));var rows=db.queryForList("SELECT * FROM login_limits WHERE key_hash=? FOR UPDATE",key);Instant now=Instant.now();
  if(rows.isEmpty()){db.update("INSERT INTO login_limits(key_hash,window_start,attempts) VALUES(?,?,1)",key,Timestamp.from(now));return;}
  Instant start=db.queryForObject("SELECT window_start FROM login_limits WHERE key_hash=?",OffsetDateTime.class,key).toInstant();
  if(start.isBefore(now.minusSeconds(900))){db.update("UPDATE login_limits SET window_start=?,attempts=1 WHERE key_hash=?",Timestamp.from(now),key);return;}
  if(((Number)rows.getFirst().get("attempts")).intValue()>=8)throw new Problem(429,"LOGIN_RATE_LIMIT","Đăng nhập chưa thành công quá nhiều lần. Vui lòng thử lại sau 15 phút.");
  db.update("UPDATE login_limits SET attempts=attempts+1 WHERE key_hash=?",key);
 }
 @Transactional public void success(String email,String ip){db.update("DELETE FROM login_limits WHERE key_hash=?",key(email,ip));}
}
