package vn.chamtrang.wallet;

import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;

/** Separate finance grants, read from the database on every sensitive request. */
@Service("financeAccess")
public class FinanceAccess {
 public static final List<String> PERMISSIONS=List.of("VIEW","VERIFY_BANK","APPROVE","EXECUTE","RECONCILE");
 private final JdbcTemplate db;private final String owner;
 public FinanceAccess(JdbcTemplate db,@Value("${app.finance-owner-email:}")String owner){this.db=db;this.owner=owner.strip().toLowerCase(Locale.ROOT);}
 public boolean owner(String email){return !owner.isBlank()&&owner.equalsIgnoreCase(email)&&admin(email);}
 private boolean admin(String email){return db.queryForObject("SELECT COUNT(*) FROM app_users WHERE email=? AND role='ADMIN'",Integer.class,email)==1;}
 public boolean can(Authentication auth,String permission){return auth!=null&&allowed(auth.getName(),permission);}
 public boolean allowed(String email,String permission){
  if(!PERMISSIONS.contains(permission)||!admin(email))return false;
  return owner(email)||db.queryForObject("SELECT COUNT(*) FROM finance_permissions p JOIN app_users u ON u.id=p.user_id WHERE u.email=? AND p.permission=?",Integer.class,email,permission)==1;
 }
 public List<String> permissions(String email){return PERMISSIONS.stream().filter(p->allowed(email,p)).toList();}
 public Object mine(String email){return Map.of("owner",owner(email),"permissions",permissions(email),"available",!owner.isBlank());}
 public Object overview(String email){
  if(!owner(email))throw new Problem(403,"FINANCE_OWNER_REQUIRED","Chỉ người phụ trách tài chính được cấu hình mới có thể cấp quyền.");
  return Map.of("permissions",PERMISSIONS,"users",db.queryForList("SELECT id,display_name,email FROM app_users WHERE role='ADMIN' ORDER BY display_name,id"),"grants",db.queryForList("SELECT user_id,permission FROM finance_permissions"));
 }
 @Transactional public void replace(String actor,UUID target,List<String> permissions){
  if(!owner(actor))throw new Problem(403,"FINANCE_OWNER_REQUIRED","Bạn chưa có quyền cấp quyền tài chính.");
  if(permissions==null||permissions.size()>PERMISSIONS.size()||!PERMISSIONS.containsAll(permissions))throw Problem.bad("Quyền tài chính không hợp lệ.");
  UUID actorId=db.queryForObject("SELECT id FROM app_users WHERE email=? FOR UPDATE",UUID.class,actor);
  var targetRows=db.queryForList("SELECT email FROM app_users WHERE id=? AND role='ADMIN' FOR UPDATE",target);
  if(targetRows.isEmpty())throw Problem.bad("Chỉ cấp quyền tài chính cho quản trị viên.");
  if(owner(targetRows.getFirst().get("email").toString()))throw Problem.bad("Quyền người phụ trách được cấu hình bên ngoài ứng dụng.");
  var distinct=new TreeSet<>(permissions);if(!distinct.isEmpty())distinct.add("VIEW");
  db.update("DELETE FROM finance_permissions WHERE user_id=?",target);
  for(String p:distinct)db.update("INSERT INTO finance_permissions(user_id,permission,granted_by) VALUES(?,?,?)",target,p,actorId);
  db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),actorId,"FINANCE_PERMISSIONS_CHANGED",target,String.join(",",distinct));
 }
}
