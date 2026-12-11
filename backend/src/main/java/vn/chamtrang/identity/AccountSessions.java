package vn.chamtrang.identity;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import jakarta.servlet.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;

@Service public class AccountSessions {
 public static final String ID="WAIN_SESSION_ID",TOKEN="WAIN_SESSION_TOKEN";
 private final JdbcTemplate db;private final SecurityTokens tokens;private final PasswordEncoder passwords;
 public AccountSessions(JdbcTemplate db,SecurityTokens tokens,PasswordEncoder passwords){this.db=db;this.tokens=tokens;this.passwords=passwords;}
 @Transactional public void track(String email,String password,HttpServletRequest request){
  var user=db.queryForMap("SELECT id,password_hash,security_version,role FROM app_users WHERE email=? FOR UPDATE",email);
  if(!passwords.matches(password,user.get("password_hash").toString()))throw new Problem(401,"CREDENTIALS_CHANGED","Mật khẩu đã thay đổi. Hãy đăng nhập lại.");
  HttpSession session=request.getSession(true);UUID previous=(UUID)session.getAttribute(ID);
  if(previous!=null)db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?",previous);
  UUID id=UUID.randomUUID();String token=tokens.token();String agent=Objects.toString(request.getHeader("User-Agent"),"Thiết bị không xác định");if(agent.length()>240)agent=agent.substring(0,240);
  db.update("INSERT INTO account_sessions(id,user_id,token_hash,security_version,role_snapshot,user_agent,expires_at) VALUES(?,?,?,?,?,?,?)",id,user.get("id"),tokens.mac("session",token),user.get("security_version"),user.get("role"),agent,Timestamp.from(Instant.now().plusSeconds(8*3600)));
  session.setAttribute(ID,id);session.setAttribute(TOKEN,token);
  var active=db.queryForList("SELECT id FROM account_sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY created_at DESC,id DESC",user.get("id"));
  for(int i=10;i<active.size();i++)db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?",active.get(i).get("id"));
 }
 public boolean valid(HttpSession session,String email){
  UUID id=(UUID)session.getAttribute(ID);Object token=session.getAttribute(TOKEN);
  var rows=db.queryForList("SELECT s.token_hash FROM account_sessions s JOIN app_users u ON u.id=s.user_id WHERE s.id=? AND u.email=? AND s.security_version=u.security_version AND s.role_snapshot=u.role AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP",id,email);
  if(token==null||rows.isEmpty()||!tokens.matches(rows.getFirst().get("token_hash").toString(),tokens.mac("session",token.toString())))return false;
  db.update("UPDATE account_sessions SET last_seen_at=CURRENT_TIMESTAMP WHERE id=? AND last_seen_at<?",id,Timestamp.from(Instant.now().minusSeconds(60)));return true;
 }
 public Object list(UUID user,HttpSession current){UUID id=current==null?null:(UUID)current.getAttribute(ID);var rows=db.queryForList("SELECT id,user_agent,created_at,last_seen_at,expires_at FROM account_sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY created_at DESC LIMIT 10",user);for(var r:rows)r.put("current",r.get("id").equals(id));return Map.of("data",rows);}
 @Transactional public void revoke(UUID user,UUID id){if(db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND revoked_at IS NULL",id,user)==0)throw Problem.missing();}
 @Transactional public void revokeOthers(UUID user,HttpSession current){UUID id=current==null?new UUID(0,0):(UUID)current.getAttribute(ID);db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND id<>? AND revoked_at IS NULL",user,id);}
 public void invalidateAll(UUID user){db.update("UPDATE app_users SET security_version=security_version+1 WHERE id=?",user);db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL",user);db.update("UPDATE transaction_authorizations SET consumed_at=CURRENT_TIMESTAMP WHERE user_id=? AND consumed_at IS NULL",user);}
 public void logout(HttpSession session){if(session!=null){Object id=session.getAttribute(ID);if(id!=null)db.update("UPDATE account_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE id=?",id);session.invalidate();}}
}
