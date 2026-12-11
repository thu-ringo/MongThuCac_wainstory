package vn.chamtrang.catalog;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import java.security.Principal;
import vn.chamtrang.identity.IdentityService;
import vn.chamtrang.common.Problem;

/** Administrative read models. Access is restricted by the /admin security matcher. */
@RestController
@RequestMapping("/api/v1/admin/workspace")
public class AdminWorkspaceController {
 private final vn.chamtrang.wallet.FinanceAccess finance;private final JdbcTemplate db;private final CatalogService catalog;private final IdentityService users;private final vn.chamtrang.wallet.PaymentService payments;
 public AdminWorkspaceController(JdbcTemplate db,CatalogService catalog,IdentityService users,vn.chamtrang.wallet.PaymentService payments,vn.chamtrang.wallet.FinanceAccess finance){this.db=db;this.catalog=catalog;this.users=users;this.payments=payments;this.finance=finance;}
 public record StoryInput(String title,String synopsis,String genre,String status,String updatedAt){}
 @PutMapping("/stories/{id}") @Transactional
 public Object editStory(@PathVariable UUID id,@RequestBody StoryInput in,Principal p){
  var user=users.profile(p.getName());var lockedChapters=db.queryForList("SELECT id FROM chapters WHERE story_id=? ORDER BY id FOR UPDATE",UUID.class,id);db.queryForObject("SELECT id FROM stories WHERE id=? FOR UPDATE",UUID.class,id);var story=catalog.story(id.toString(),user);
  if(!story.updatedAt().equals(in.updatedAt()))throw new Problem(409,"CONFLICT","Tác phẩm đã thay đổi. Hãy tải lại thông tin.");
  if(in.title()==null||in.title().strip().length()<3||in.title().length()>200||in.synopsis()==null||in.synopsis().strip().length()<20||in.synopsis().length()>2000||!catalog.validGenre(in.genre())||!Set.of("PUBLISHED","DRAFT").contains(in.status()))throw Problem.bad("Thông tin tác phẩm không hợp lệ.");
  if("PUBLISHED".equals(in.status())&&db.queryForObject("SELECT COUNT(*) FROM chapters WHERE story_id=? AND status='PUBLISHED'",Long.class,id)==0)throw Problem.bad("Cần duyệt ít nhất một chương trước khi công khai tác phẩm.");
  if("DRAFT".equals(in.status()))for(UUID chapter:lockedChapters)db.update("UPDATE chapter_releases SET status='CANCELLED',completed_at=CURRENT_TIMESTAMP WHERE chapter_id=? AND status='PENDING'",chapter);
  db.update("UPDATE stories SET title=?,synopsis=?,genre=?,status=?,search_text=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",in.title().strip(),in.synopsis().strip(),in.genre(),in.status(),CatalogService.fold(in.title()+" "+story.authorName()),id);
  db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),user.id(),"ADMIN_EDIT_STORY",id,in.title().strip());return Map.of("data",catalog.story(id.toString(),user));
 }
 @GetMapping
 public Object data(Principal principal){
  var since=Timestamp.from(Instant.now().minusSeconds(30L*86400));
  var result=new LinkedHashMap<String,Object>();
  result.put("users",db.queryForList("SELECT id,display_name,email,role,created_at FROM app_users ORDER BY created_at DESC LIMIT 500"));
  result.put("stories",db.queryForList("SELECT s.id,s.slug,s.title,s.author_name,s.genre,s.cover_url,s.status,s.updated_at,(SELECT COUNT(*) FROM reading_events e WHERE e.story_id=s.id AND e.event_type='READ_START') reads FROM stories s ORDER BY s.updated_at DESC LIMIT 500"));
  result.put("genres",db.queryForList("SELECT genre,COUNT(*) total FROM stories GROUP BY genre ORDER BY total DESC,genre"));
  result.put("orders",db.queryForList("SELECT u.id,s.title,c.title chapter_title,a.display_name,u.price_paid,u.created_at FROM chapter_unlocks u JOIN chapters c ON c.id=u.chapter_id JOIN stories s ON s.id=c.story_id JOIN app_users a ON a.id=u.user_id ORDER BY u.created_at DESC LIMIT 500"));
  result.put("topups",db.queryForList("SELECT o.id,a.display_name,o.amount_vnd,o.coins,o.status,o.provider,o.created_at FROM topup_orders o JOIN app_users a ON a.id=o.user_id ORDER BY o.created_at DESC LIMIT 500"));
  result.put("support",db.queryForList("SELECT t.id,t.subject,t.body,t.category,t.status,t.created_at,u.display_name,u.email FROM support_tickets t JOIN app_users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 100"));
  result.put("activity",db.queryForList("SELECT e.id,e.action,e.detail,e.created_at,COALESCE(u.display_name,'Hệ thống') actor FROM audit_events e LEFT JOIN app_users u ON e.actor_id=u.id ORDER BY e.created_at DESC LIMIT 100"));
  result.put("daily",db.queryForList("SELECT CAST(created_at AS DATE) read_date,COUNT(*) total FROM reading_events WHERE event_type='READ_START' AND created_at>=? GROUP BY CAST(created_at AS DATE) ORDER BY CAST(created_at AS DATE)",since));
  result.put("totals",Map.of("users",count("app_users"),"stories",count("stories"),"orders",count("chapter_unlocks"),"pending",db.queryForObject("SELECT COUNT(*) FROM chapters WHERE review_status='SUBMITTED'",Long.class),"reads",db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE event_type='READ_START'",Long.class)));
  result.put("system",Map.of("database",db.queryForObject("SELECT 1",Integer.class)==1,"serverTime",Instant.now().toString(),"paymentMode",payments.mode(),"backup","Chưa có lịch sao lưu tự động"));
  if(!finance.allowed(principal.getName(),"VIEW")){result.put("orders",List.of());result.put("topups",List.of());result.put("activity",db.queryForList("SELECT e.id,e.action,e.detail,e.created_at,COALESCE(u.display_name,'Hệ thống') actor FROM audit_events e LEFT JOIN app_users u ON e.actor_id=u.id WHERE e.action NOT LIKE '%WITHDRAWAL%' AND e.action NOT LIKE '%BANK_%' AND e.action NOT LIKE '%PAYOUT%' AND e.action NOT LIKE '%FINANCE%' ORDER BY e.created_at DESC LIMIT 100"));}
  return result;
 }
 private long count(String table){return db.queryForObject("SELECT COUNT(*) FROM "+table,Long.class);}
}
