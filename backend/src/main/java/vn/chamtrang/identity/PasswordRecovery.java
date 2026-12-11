package vn.chamtrang.identity;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import java.nio.charset.StandardCharsets;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;

@Service public class PasswordRecovery {
 private final JdbcTemplate db;private final SecurityTokens tokens;private final SecurityRateLimiter limits;private final MailOutbox mail;private final PasswordEncoder encoder;private final AccountSessions sessions;
 public PasswordRecovery(JdbcTemplate db,SecurityTokens tokens,SecurityRateLimiter limits,MailOutbox mail,PasswordEncoder encoder,AccountSessions sessions){this.db=db;this.tokens=tokens;this.limits=limits;this.mail=mail;this.encoder=encoder;this.sessions=sessions;}
 public void limit(String email,String ip){limits.take("reset-ip",ip,15,3600);limits.take("reset-email",email.strip().toLowerCase(Locale.ROOT),3,900);}
 public static void validatePassword(String value){if(value==null||value.codePointCount(0,value.length())<10||value.getBytes(StandardCharsets.UTF_8).length>72)throw Problem.bad("Mật khẩu cần ít nhất 10 ký tự và tối đa 72 byte UTF-8.");}
 @Transactional public Object request(String email){
  email=email.strip().toLowerCase(Locale.ROOT);if(email.length()>254)throw Problem.bad("Email không hợp lệ.");
  var users=db.queryForList("SELECT id FROM app_users WHERE email=? FOR UPDATE",email);UUID user=users.isEmpty()?null:(UUID)users.getFirst().get("id");
  UUID id=UUID.randomUUID();String otp=tokens.otp();if(user!=null)db.update("UPDATE password_resets SET consumed=TRUE,otp_hash='' WHERE user_id=? AND consumed=FALSE",user);
  db.update("INSERT INTO password_resets(id,user_id,email,otp_hash,expires_at) VALUES(?,?,?,?,?)",id,user,email,tokens.mac("password-reset",id+":"+otp),Timestamp.from(Instant.now().plusSeconds(600)));
  if(user!=null)mail.enqueue(email,"Wain Story — Khôi phục mật khẩu","Mã khôi phục mật khẩu: "+otp+"\nMã dùng một lần, có hiệu lực 10 phút. Không chia sẻ mã. Nếu không yêu cầu, bạn có thể bỏ qua email này.");
  return Map.of("challengeId",id,"expiresInSeconds",600,"resendAfterSeconds",60,"message","Nếu email có tài khoản, hướng dẫn khôi phục sẽ được gửi đến hộp thư của bạn.");
 }
 @Transactional(noRollbackFor=Problem.class) public void reset(UUID id,String otp,String password){
  validatePassword(password);var first=db.queryForList("SELECT user_id FROM password_resets WHERE id=?",id);if(first.isEmpty())throw invalid();UUID user=(UUID)first.getFirst().get("user_id");
  if(user!=null)db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);
  var row=db.queryForMap("SELECT * FROM password_resets WHERE id=? FOR UPDATE",id);
  Instant expiry=db.queryForObject("SELECT expires_at FROM password_resets WHERE id=?",OffsetDateTime.class,id).toInstant();
  if((Boolean)row.get("consumed")||Instant.now().isAfter(expiry)||((Number)row.get("attempts")).intValue()>=5)throw invalid();
  db.update("UPDATE password_resets SET attempts=attempts+1 WHERE id=?",id);
  if(user==null||otp==null||!otp.matches("[0-9]{6}")||!tokens.matches(row.get("otp_hash").toString(),tokens.mac("password-reset",id+":"+otp)))throw invalid();
  db.update("UPDATE app_users SET password_hash=? WHERE id=?",encoder.encode(password),user);sessions.invalidateAll(user);
  db.update("UPDATE password_resets SET consumed=TRUE,otp_hash='' WHERE user_id=?",user);
  audit(user,"PASSWORD_RESET");
  mail.enqueue(row.get("email").toString(),"Wain Story — Mật khẩu đã thay đổi","Mật khẩu tài khoản vừa được đặt lại. Các phiên đăng nhập đã kết thúc. Nếu không phải bạn thực hiện, hãy khôi phục tài khoản và liên hệ hỗ trợ ngay.");
 }
 @Transactional public void change(UUID user,String current,String next){
  validatePassword(next);var row=db.queryForMap("SELECT password_hash,email FROM app_users WHERE id=? FOR UPDATE",user);
  if(current==null||current.getBytes(StandardCharsets.UTF_8).length>72||!encoder.matches(current,row.get("password_hash").toString()))throw new Problem(403,"REAUTH_REQUIRED","Mật khẩu hiện tại chưa đúng.");
  if(encoder.matches(next,row.get("password_hash").toString()))throw Problem.bad("Hãy chọn mật khẩu mới khác mật khẩu hiện tại.");
  db.update("UPDATE app_users SET password_hash=? WHERE id=?",encoder.encode(next),user);sessions.invalidateAll(user);db.update("UPDATE password_resets SET consumed=TRUE,otp_hash='' WHERE user_id=?",user);audit(user,"PASSWORD_CHANGED");
  mail.enqueue(row.get("email").toString(),"Wain Story — Mật khẩu đã thay đổi","Mật khẩu vừa được thay đổi. Tất cả phiên đăng nhập đã kết thúc. Không phải bạn thực hiện? Hãy khôi phục tài khoản và liên hệ hỗ trợ.");
 }
 private Problem invalid(){return new Problem(400,"RESET_INVALID","Mã không hợp lệ, đã hết hạn hoặc đã dùng. Hãy yêu cầu mã mới.");}
 private void audit(UUID user,String action){db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),user,action,user,"Đã thu hồi tất cả phiên đăng nhập");}
}
