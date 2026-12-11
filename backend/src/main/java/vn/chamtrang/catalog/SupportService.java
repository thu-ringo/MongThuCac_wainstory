package vn.chamtrang.catalog;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.identity.IdentityService.Profile;
import vn.chamtrang.reading.UserNotifications;
import vn.chamtrang.common.Problem;

@Service public class SupportService {
 private final JdbcTemplate db;private final UserNotifications notices;private final int responseHours;
 private static final Set<String> STATUSES=Set.of("OPEN","IN_PROGRESS","WAITING_USER","RESOLVED","CLOSED");
 public SupportService(JdbcTemplate db,UserNotifications notices,@Value("${app.support-response-hours:48}")int hours){this.db=db;this.notices=notices;this.responseHours=Math.max(1,Math.min(336,hours));}
 public Object mine(UUID user){return Map.of("data",db.queryForList("SELECT id,subject,body,category,status,version,created_at,updated_at,first_response_due_at,first_response_at FROM support_tickets WHERE user_id=? ORDER BY updated_at DESC LIMIT 100",user));}
 private Map<String,Object> ticket(UUID id,Profile user,boolean lock){var r=db.queryForList("SELECT * FROM support_tickets WHERE id=?"+(lock?" FOR UPDATE":""),id).stream().findFirst().orElseThrow(Problem::missing);if(!user.role().equals("ADMIN")&&!user.id().equals(r.get("user_id")))throw Problem.missing();return r;}
 public Object detail(UUID id,Profile user){var r=new LinkedHashMap<String,Object>(ticket(id,user,false));r.put("messages",db.queryForList("SELECT m.id,m.body,m.staff,m.created_at,u.display_name FROM support_messages m JOIN app_users u ON u.id=m.author_id WHERE m.ticket_id=? ORDER BY m.created_at,m.id LIMIT 500",id));return r;}
 @Transactional public UUID create(Profile user,String subject,String body,String category){
  if(subject==null||subject.strip().length()<5||subject.length()>180||body==null||body.strip().length()<10||body.length()>1000||category==null||!Set.of("general","account","reading","writing","payment","copyright","technical").contains(category))throw Problem.bad("Kiểm tra tiêu đề (5–180 ký tự), nội dung (10–1.000 ký tự) và danh mục hỗ trợ.");
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());if(db.queryForObject("SELECT COUNT(*) FROM support_tickets WHERE user_id=? AND created_at>?",Integer.class,user.id(),Timestamp.from(Instant.now().minusSeconds(3600)))>=5)throw new Problem(429,"RATE_LIMIT","Bạn đã gửi 5 yêu cầu trong giờ qua. Vui lòng chờ phản hồi.");
  UUID id=UUID.randomUUID();db.update("INSERT INTO support_tickets(id,user_id,subject,body,category,first_response_due_at) VALUES(?,?,?,?,?,?)",id,user.id(),subject.strip(),body.strip(),category,Timestamp.from(Instant.now().plusSeconds(responseHours*3600L)));
  for(UUID admin:db.queryForList("SELECT id FROM app_users WHERE role='ADMIN' ORDER BY id LIMIT 100",UUID.class))notices.push(admin,"support-new:"+id,"system","Yêu cầu hỗ trợ mới",subject.strip(),"/quan-tri/ho-tro?ticket="+id);return id;
 }
 public Object queue(String status,int page){if(!status.equals("all")&&!STATUSES.contains(status)||page<0||page>10000)throw Problem.bad("Bộ lọc hỗ trợ không hợp lệ.");String where=status.equals("all")?"":" WHERE t.status=?";var args=new ArrayList<Object>();if(!status.equals("all"))args.add(status);long total=db.queryForObject("SELECT COUNT(*) FROM support_tickets t"+where,Long.class,args.toArray());args.add(30);args.add(page*30);return Map.of("data",db.queryForList("SELECT t.*,u.display_name FROM support_tickets t JOIN app_users u ON u.id=t.user_id"+where+" ORDER BY t.updated_at DESC,t.id DESC LIMIT ? OFFSET ?",args.toArray()),"total",total,"page",page,"responseHours",responseHours,"overdue",db.queryForObject("SELECT COUNT(*) FROM support_tickets WHERE first_response_at IS NULL AND first_response_due_at<CURRENT_TIMESTAMP AND status NOT IN ('RESOLVED','CLOSED')",Long.class),"admins",db.queryForList("SELECT id,display_name FROM app_users WHERE role='ADMIN' ORDER BY display_name LIMIT 100"));}
 @Transactional public UUID reply(UUID id,Profile user,String body,UUID mutation,int version){
  var r=ticket(id,user,true);if(body==null||body.strip().length()<2||body.length()>4000||mutation==null)throw Problem.bad("Phản hồi từ 2 đến 4.000 ký tự và cần mã yêu cầu.");
  var old=db.queryForList("SELECT id,body FROM support_messages WHERE ticket_id=? AND author_id=? AND mutation_id=?",id,user.id(),mutation);if(!old.isEmpty()){if(!body.strip().equals(old.getFirst().get("body")))throw new Problem(409,"MUTATION_CONFLICT","Mã phản hồi đã dùng với nội dung khác.");return (UUID)old.getFirst().get("id");}
  if(((Number)r.get("version")).intValue()!=version)throw new Problem(409,"VERSION_CONFLICT","Yêu cầu đã có cập nhật. Hãy tải lại trước khi trả lời.");if(r.get("status").equals("CLOSED"))throw new Problem(409,"TICKET_CLOSED","Yêu cầu đã đóng. Hãy mở yêu cầu mới hoặc nhờ quản trị mở lại.");
  if(db.queryForObject("SELECT COUNT(*) FROM support_messages WHERE ticket_id=?",Integer.class,id)>=500)throw new Problem(409,"THREAD_LIMIT","Luồng đã dài. Hãy tạo yêu cầu mới và dẫn mã yêu cầu này.");
  UUID message=UUID.randomUUID();boolean staff=user.role().equals("ADMIN");db.update("INSERT INTO support_messages(id,ticket_id,author_id,body,mutation_id,staff) VALUES(?,?,?,?,?,?)",message,id,user.id(),body.strip(),mutation,staff);
  db.update("UPDATE support_tickets SET status=?,version=version+1,updated_at=CURRENT_TIMESTAMP,assigned_to=CASE WHEN ? THEN COALESCE(assigned_to,?) ELSE assigned_to END,first_response_at=CASE WHEN ? THEN COALESCE(first_response_at,CURRENT_TIMESTAMP) ELSE first_response_at END WHERE id=?",staff?"WAITING_USER":"IN_PROGRESS",staff,user.id(),staff,id);
  if(staff&&!user.id().equals(r.get("user_id")))notices.push((UUID)r.get("user_id"),"support-reply:"+message,"system","Đội hỗ trợ đã phản hồi",r.get("subject").toString(),"/ho-tro?ticket="+id);
  if(!staff){var agents=db.queryForList("SELECT id FROM app_users WHERE role='ADMIN' ORDER BY id LIMIT 100",UUID.class);for(UUID agent:agents)notices.push(agent,"support-user-reply:"+message,"system","Khách hàng bổ sung yêu cầu hỗ trợ",r.get("subject").toString(),"/quan-tri/ho-tro?ticket="+id);}
  return message;
 }
 @Transactional public void update(UUID id,Profile admin,int version,String status,UUID assignee){
  if(!admin.role().equals("ADMIN"))throw new Problem(403,"FORBIDDEN","Chỉ quản trị viên được xử lý hỗ trợ.");var r=ticket(id,admin,true);if(version!=((Number)r.get("version")).intValue())throw new Problem(409,"VERSION_CONFLICT","Yêu cầu đã thay đổi.");if(status==null||!STATUSES.contains(status))throw Problem.bad("Trạng thái không hợp lệ.");if(assignee!=null&&db.queryForObject("SELECT COUNT(*) FROM app_users WHERE id=? AND role='ADMIN'",Integer.class,assignee)!=1)throw Problem.bad("Chọn nhân sự quản trị hợp lệ.");
  db.update("UPDATE support_tickets SET status=?,assigned_to=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",status,assignee,id);
  db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),admin.id(),"SUPPORT_STATUS",id,status);
  notices.push((UUID)r.get("user_id"),"support-state:"+id+":"+(version+1),"system","Yêu cầu hỗ trợ đã được cập nhật",r.get("subject")+" · "+status,"/ho-tro?ticket="+id);
 }
}
