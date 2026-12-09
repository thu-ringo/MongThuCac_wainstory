package vn.chamtrang.identity;
import java.util.*;
import java.util.Locale;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;
@Service
public class IdentityService implements UserDetailsService {
 public record Profile(UUID id,String email,String displayName,String role,String bio,String handle,String avatarUrl){}
 private final JdbcTemplate db; private final PasswordEncoder encoder;
 public IdentityService(JdbcTemplate db,PasswordEncoder encoder){this.db=db;this.encoder=encoder;}
 public Profile profile(String email){return db.query("SELECT * FROM app_users WHERE email=?",(r,n)->new Profile(r.getObject("id",UUID.class),r.getString("email"),r.getString("display_name"),r.getString("role"),r.getString("author_bio"),r.getString("user_handle")==null?"u_"+r.getObject("id",UUID.class).toString().replace("-","").substring(0,20):r.getString("user_handle"),r.getString("avatar_url")),email).stream().findFirst().orElseThrow(Problem::missing);}
 public UserDetails loadUserByUsername(String email){return db.query("SELECT * FROM app_users WHERE email=?",(r,n)->User.withUsername(r.getString("email")).password(r.getString("password_hash")).roles(r.getString("role")).build(),email.toLowerCase(Locale.ROOT).strip()).stream().findFirst().orElseThrow(()->new UsernameNotFoundException("Tài khoản không tồn tại"));}
 @Transactional public Profile register(String email,String name,String password){
  email=email.strip().toLowerCase(Locale.ROOT); name=name.strip();
  if(!db.queryForList("SELECT id FROM app_users WHERE email=?",email).isEmpty())throw new Problem(409,"EMAIL_EXISTS","Email này đã được đăng ký.");
  UUID id=UUID.randomUUID();db.update("INSERT INTO app_users(id,email,password_hash,display_name,role) VALUES(?,?,?,?,?)",id,email,encoder.encode(password),name,"USER");db.update("INSERT INTO wallets(user_id,balance) VALUES(?,0)",id);return profile(email);
 }
 @Transactional public Profile updateBio(String email,String bio){if(bio.length()>2000)throw Problem.bad("Giới thiệu tối đa 2.000 ký tự.");db.update("UPDATE app_users SET author_bio=? WHERE email=?",bio.strip(),email);return profile(email);}
}
