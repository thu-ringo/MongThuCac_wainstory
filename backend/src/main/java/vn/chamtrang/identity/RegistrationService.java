package vn.chamtrang.identity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;

@Service
public class RegistrationService {
 private final JdbcTemplate db;
 private final PasswordEncoder passwords;
 private final JavaMailSender mail;
 private final IdentityService users;
 private final String secret,from;
 private final SecureRandom random=new SecureRandom();
 public RegistrationService(JdbcTemplate db,PasswordEncoder passwords,JavaMailSender mail,IdentityService users,@Value("${app.otp-secret}")String secret,@Value("${app.mail-from}")String from){this.db=db;this.passwords=passwords;this.mail=mail;this.users=users;this.secret=secret;this.from=from;}
 public record Challenge(UUID challengeId,int expiresInSeconds,int resendAfterSeconds,String message){}
 public String digest(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest((secret+":"+value).getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 @Transactional
 public Challenge request(String email,String name,String password,String remoteAddress){
  email=email.strip().toLowerCase(Locale.ROOT);name=name.strip();
  if(email.length()>254||name.length()<2||name.length()>120||password.getBytes(StandardCharsets.UTF_8).length>72)throw Problem.bad("Kiểm tra email, tên và mật khẩu (tối đa 72 byte UTF-8).");
  String ip=digest("ip:"+remoteAddress);Instant now=Instant.now();
  Integer recent=db.queryForObject("SELECT COUNT(*) FROM registration_challenges WHERE email=? AND created_at>?",Integer.class,email,Timestamp.from(now.minusSeconds(60)));
  Integer hourly=db.queryForObject("SELECT COUNT(*) FROM registration_challenges WHERE request_ip_hash=? AND created_at>?",Integer.class,ip,Timestamp.from(now.minusSeconds(3600)));
  if(recent>0||hourly>=10)throw new Problem(429,"OTP_RATE_LIMIT","Vui lòng chờ trước khi gửi lại mã. Mỗi địa chỉ mạng được gửi tối đa 10 yêu cầu/giờ.");
  UUID id=UUID.randomUUID();String otp=String.format(Locale.ROOT,"%06d",random.nextInt(1_000_000));
  // No account exists until this challenge is verified. The password is hashed immediately.
  db.update("INSERT INTO registration_challenges(id,email,display_name,password_hash,otp_hash,expires_at,request_ip_hash) VALUES(?,?,?,?,?,?,?)",id,email,name,passwords.encode(password),digest(id+":"+otp),Timestamp.from(now.plusSeconds(300)),ip);
  SimpleMailMessage message=new SimpleMailMessage();message.setFrom(from);message.setTo(email);message.setSubject("Mộng Thư Các — Mã xác thực đăng ký");message.setText("Chào "+name+",\n\nMã xác thực của bạn là: "+otp+"\n\nMã có hiệu lực trong 5 phút, chỉ dùng một lần. Không chia sẻ mã này với người khác.\nNếu bạn không đăng ký, hãy bỏ qua email này.\n\nMộng Thư Các");
  try{mail.send(message);}catch(Exception ex){throw new Problem(503,"EMAIL_UNAVAILABLE","Chưa gửi được email xác thực. Vui lòng thử lại sau hoặc kiểm tra cấu hình dịch vụ email.");}
  return new Challenge(id,300,60,"Mã xác thực đã được gửi tới email của bạn.");
 }
 // Wrong attempts must commit rather than roll back with the returned validation error.
 @Transactional(noRollbackFor=Problem.class)
 public IdentityService.Profile verify(UUID id,String otp){
  var row=db.queryForList("SELECT * FROM registration_challenges WHERE id=? FOR UPDATE",id).stream().findFirst().orElseThrow(()->Problem.bad("Yêu cầu xác thực không tồn tại."));
  if((Boolean)row.get("consumed"))throw new Problem(409,"OTP_USED","Mã đã được sử dụng. Hãy đăng nhập.");
  Instant expiry=db.queryForObject("SELECT expires_at FROM registration_challenges WHERE id=?",java.time.OffsetDateTime.class,id).toInstant();
  if(Instant.now().isAfter(expiry))throw new Problem(410,"OTP_EXPIRED","Mã đã hết hạn. Hãy gửi lại mã mới.");
  if(((Number)row.get("attempts")).intValue()>=5)throw new Problem(429,"OTP_LOCKED","Bạn đã nhập sai quá 5 lần. Hãy yêu cầu mã mới.");
  db.update("UPDATE registration_challenges SET attempts=attempts+1 WHERE id=?",id);
  byte[] expected=((String)row.get("otp_hash")).getBytes(StandardCharsets.US_ASCII);
  byte[] supplied=digest(id+":"+otp).getBytes(StandardCharsets.US_ASCII);
  if(otp==null||!otp.matches("[0-9]{6}")||!MessageDigest.isEqual(expected,supplied))throw new Problem(400,"OTP_INVALID","Mã xác thực chưa đúng.");
  String email=(String)row.get("email");
  if(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE email=?",Integer.class,email)>0)throw new Problem(409,"EMAIL_EXISTS","Email này đã có tài khoản. Hãy đăng nhập.");
  UUID user=UUID.randomUUID();db.update("INSERT INTO app_users(id,email,password_hash,display_name,role) VALUES(?,?,?,?,'USER')",user,email,row.get("password_hash"),row.get("display_name"));db.update("INSERT INTO wallets(user_id,balance) VALUES(?,0)",user);
  db.update("UPDATE registration_challenges SET consumed=TRUE,otp_hash='',password_hash='' WHERE email=?",email);
  return users.profile(email);
 }
}
