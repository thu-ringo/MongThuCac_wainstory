package vn.chamtrang.wallet;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import vn.chamtrang.identity.LoginProtection;
import vn.chamtrang.common.Problem;
/** Called outside the financial transaction so failed-attempt limits always commit. */
@Service public class FinanceAuth {
 private final JdbcTemplate db;private final PasswordEncoder encoder;private final LoginProtection limits;
 private final TransactionAuthorization transactions;private final boolean required;
 public FinanceAuth(JdbcTemplate db,PasswordEncoder encoder,LoginProtection limits,TransactionAuthorization transactions,@org.springframework.beans.factory.annotation.Value("${app.finance-mfa-required:true}")boolean required){this.db=db;this.encoder=encoder;this.limits=limits;this.transactions=transactions;this.required=required;}
 public void bound(UUID user,String password,String intent,java.util.Map<String,String> data){verify(user,password);if(required){var attributes=(org.springframework.web.context.request.ServletRequestAttributes)org.springframework.web.context.request.RequestContextHolder.currentRequestAttributes();transactions.consume(user,intent,data,attributes.getRequest());}}
 public void verify(UUID user,String password){
  var row=db.queryForMap("SELECT email,password_hash FROM app_users WHERE id=?",user);
  String key="finance:"+row.get("email");limits.reserve(key,"finance");
  if(password==null||password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72||!encoder.matches(password,(String)row.get("password_hash")))throw new Problem(403,"REAUTH_REQUIRED","Mật khẩu xác nhận chưa đúng.");
  limits.success(key,"finance");
 }
}
