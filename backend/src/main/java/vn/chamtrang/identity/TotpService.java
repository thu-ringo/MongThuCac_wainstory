package vn.chamtrang.identity;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;

@Service public class TotpService {
 private final JdbcTemplate db;private final SecurityTokens tokens;private final AccountSessions sessions;private final SecureRandom random=new SecureRandom();
 public TotpService(JdbcTemplate db,SecurityTokens tokens,AccountSessions sessions){this.db=db;this.tokens=tokens;this.sessions=sessions;}
 public boolean enabled(UUID user){return db.queryForObject("SELECT COUNT(*) FROM mfa_credentials WHERE user_id=? AND enabled=TRUE",Integer.class,user)>0;}
 public Object status(UUID user){return Map.of("enabled",enabled(user),"recoveryCodesRemaining",db.queryForObject("SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id=? AND used_at IS NULL",Integer.class,user));}
 @Transactional public Object setup(UUID user,String email){
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);if(enabled(user))throw Problem.bad("MFA đang bật. Hãy tắt bằng mã xác thực trước khi thiết lập lại.");
  byte[] bytes=new byte[20];random.nextBytes(bytes);String secret=base32(bytes);String encrypted=tokens.encrypt("totp:"+user,secret);Timestamp expires=Timestamp.from(Instant.now().plusSeconds(600));
  if(db.update("UPDATE mfa_credentials SET pending_ciphertext=?,pending_expires_at=? WHERE user_id=?",encrypted,expires,user)==0)db.update("INSERT INTO mfa_credentials(user_id,pending_ciphertext,pending_expires_at) VALUES(?,?,?)",user,encrypted,expires);
  String label=java.net.URLEncoder.encode("Wain Story:"+email,StandardCharsets.UTF_8).replace("+","%20");return Map.of("secret",secret,"uri","otpauth://totp/"+label+"?secret="+secret+"&issuer=Wain%20Story&algorithm=SHA1&digits=6&period=30","expiresInSeconds",600);
 }
 @Transactional public List<String> confirm(UUID user,String code){
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);var rows=db.queryForList("SELECT * FROM mfa_credentials WHERE user_id=? FOR UPDATE",user);if(rows.isEmpty()||rows.getFirst().get("pending_ciphertext")==null||enabled(user))throw Problem.bad("Hãy bắt đầu thiết lập MFA mới.");
  Instant expires=db.queryForObject("SELECT pending_expires_at FROM mfa_credentials WHERE user_id=?",OffsetDateTime.class,user).toInstant();if(Instant.now().isAfter(expires))throw Problem.bad("Thiết lập MFA đã hết hạn.");
  var row=rows.getFirst();long counter=counter(tokens.decrypt("totp:"+user,row.get("pending_ciphertext").toString()),code);if(counter<0)throw invalid();
  db.update("UPDATE mfa_credentials SET secret_ciphertext=pending_ciphertext,pending_ciphertext=NULL,pending_expires_at=NULL,enabled=TRUE,last_counter=?,enabled_at=CURRENT_TIMESTAMP WHERE user_id=?",counter,user);
  var result=regenerate(user);audit(user,"MFA_ENABLED");return result;
 }
 @Transactional public void verify(UUID user,String code){
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);
  var rows=db.queryForList("SELECT * FROM mfa_credentials WHERE user_id=? AND enabled=TRUE FOR UPDATE",user);if(rows.isEmpty())throw new Problem(403,"MFA_SETUP_REQUIRED","Hãy bật xác thực hai bước trong Bảo mật tài khoản trước khi thực hiện giao dịch tài chính.");
  var row=rows.getFirst();String value=code==null?"":code.strip().replace("-","").toUpperCase(Locale.ROOT);
  if(value.matches("[A-Z2-7]{20}")){
   if(db.update("UPDATE mfa_recovery_codes SET used_at=CURRENT_TIMESTAMP WHERE user_id=? AND code_hash=? AND used_at IS NULL",user,tokens.mac("mfa-recovery:"+user,value))!=1)throw invalid();audit(user,"MFA_RECOVERY_USED");return;
  }
  long counter=counter(tokens.decrypt("totp:"+user,row.get("secret_ciphertext").toString()),value);
  if(counter<0||counter<=((Number)row.get("last_counter")).longValue())throw new Problem(403,"MFA_INVALID","Mã xác thực chưa đúng hoặc đã sử dụng. Hãy chờ mã tiếp theo trong ứng dụng xác thực.");
  db.update("UPDATE mfa_credentials SET last_counter=? WHERE user_id=?",counter,user);
 }
 @Transactional public void disable(UUID user,String code){verify(user,code);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);db.update("DELETE FROM mfa_recovery_codes WHERE user_id=?",user);db.update("DELETE FROM mfa_credentials WHERE user_id=?",user);sessions.invalidateAll(user);audit(user,"MFA_DISABLED");}
 private List<String> regenerate(UUID user){db.update("DELETE FROM mfa_recovery_codes WHERE user_id=?",user);var result=new ArrayList<String>();for(int i=0;i<10;i++){byte[] bytes=new byte[12];random.nextBytes(bytes);String value=base32(bytes).substring(0,20);result.add(value);db.update("INSERT INTO mfa_recovery_codes(user_id,code_hash) VALUES(?,?)",user,tokens.mac("mfa-recovery:"+user,value));}return result;}
 private long counter(String secret,String code){if(code==null||!code.matches("[0-9]{6}"))return -1;long now=Instant.now().getEpochSecond()/30;for(long t=now-1;t<=now+1;t++)if(tokens.matches(generate(secret,t),code))return t;return -1;}
 public static String generate(String secret,long counter){try{Mac mac=Mac.getInstance("HmacSHA1");mac.init(new SecretKeySpec(unbase32(secret),"HmacSHA1"));byte[] value=mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());int offset=value[value.length-1]&15;int number=((value[offset]&127)<<24)|((value[offset+1]&255)<<16)|((value[offset+2]&255)<<8)|(value[offset+3]&255);return String.format(Locale.ROOT,"%06d",number%1000000);}catch(Exception e){throw new IllegalStateException(e);}}
 private static String base32(byte[] bytes){String alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";StringBuilder out=new StringBuilder();int buffer=0,bits=0;for(byte b:bytes){buffer=(buffer<<8)|(b&255);bits+=8;while(bits>=5){bits-=5;out.append(alphabet.charAt((buffer>>bits)&31));}}if(bits>0)out.append(alphabet.charAt((buffer<<(5-bits))&31));return out.toString();}
 private static byte[] unbase32(String text){var out=new java.io.ByteArrayOutputStream();int buffer=0,bits=0;for(char c:text.toCharArray()){int index="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);if(index<0)throw new IllegalArgumentException();buffer=(buffer<<5)|index;bits+=5;if(bits>=8){bits-=8;out.write((buffer>>bits)&255);}}return out.toByteArray();}
 private Problem invalid(){return new Problem(403,"MFA_INVALID","Mã xác thực chưa đúng.");}
 private void audit(UUID user,String action){db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),user,action,user,"Xác thực hai bước");}
}
