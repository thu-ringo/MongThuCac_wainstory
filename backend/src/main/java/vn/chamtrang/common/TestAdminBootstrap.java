package vn.chamtrang.common;
import java.util.UUID;
import org.springframework.boot.*;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
@Component
public class TestAdminBootstrap implements ApplicationRunner {
 private final JdbcTemplate db;private final PasswordEncoder encoder;private final boolean demo;private final String password;
 public TestAdminBootstrap(JdbcTemplate db,PasswordEncoder encoder,@Value("${app.demo}")boolean demo,@Value("${APP_TEST_ADMIN_PASSWORD:}")String password){this.db=db;this.encoder=encoder;this.demo=demo;this.password=password;}
 @Override @Transactional public void run(ApplicationArguments args){
  if(!demo||password.length()<14)return;
  String email="quantri@mongthucac.local";
  if(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE email=?",Integer.class,email)>0)return;
  UUID id=UUID.randomUUID();
  db.update("INSERT INTO app_users(id,email,password_hash,display_name,role) VALUES(?,?,?,?,?)",id,email,encoder.encode(password),"Quản trị Mộng Thư Các","ADMIN");
  db.update("INSERT INTO wallets(user_id,balance) VALUES(?,0)",id);
 }
}
