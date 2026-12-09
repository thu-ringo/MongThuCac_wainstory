package vn.chamtrang.catalog;

import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.common.Problem;
import vn.chamtrang.identity.IdentityService;

@RestController @RequestMapping("/api/v1/me")
public class ReaderCenterController {
 private final JdbcTemplate db;private final IdentityService users;private final CatalogService catalog;
 public ReaderCenterController(JdbcTemplate db,IdentityService users,CatalogService catalog){this.db=db;this.users=users;this.catalog=catalog;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 @GetMapping("/reading-library")
 public Object library(Principal p){
  UUID id=uid(p);var out=new ArrayList<Object>();
  var rows=db.queryForList("SELECT s.id,p.chapter_id,p.updated_at,COALESCE(c.sequence,0) sequence,c.title chapter_title,(SELECT COUNT(*) FROM chapters cc WHERE cc.story_id=s.id AND cc.status='PUBLISHED') chapters,(SELECT COUNT(*) FROM library_items l WHERE l.story_id=s.id AND l.user_id=?) saved,(SELECT COUNT(*) FROM favorite_stories f WHERE f.story_id=s.id AND f.user_id=?) favorite FROM stories s LEFT JOIN reading_progress p ON p.story_id=s.id AND p.user_id=? LEFT JOIN chapters c ON c.id=p.chapter_id WHERE s.status='PUBLISHED' AND (p.user_id IS NOT NULL OR EXISTS(SELECT 1 FROM library_items l WHERE l.story_id=s.id AND l.user_id=?) OR EXISTS(SELECT 1 FROM favorite_stories f WHERE f.story_id=s.id AND f.user_id=?)) ORDER BY p.updated_at DESC NULLS LAST,s.updated_at DESC LIMIT 500",id,id,id,id,id);
  for(var r:rows){var item=new LinkedHashMap<String,Object>();item.put("story",catalog.story(r.get("id").toString(),users.profile(p.getName())));item.put("chapterId",r.get("chapter_id"));item.put("chapterTitle",r.get("chapter_title"));item.put("updatedAt",r.get("updated_at"));item.put("sequence",r.get("sequence"));item.put("chapters",r.get("chapters"));item.put("saved",((Number)r.get("saved")).longValue()>0);item.put("favorite",((Number)r.get("favorite")).longValue()>0);out.add(item);}
  return Map.of("data",out);
 }
 @PostMapping("/favorites/{story}") @Transactional
 public Object favorite(@PathVariable UUID story,Principal p){catalog.story(story.toString(),users.profile(p.getName()));UUID id=uid(p);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,id);db.update("INSERT INTO favorite_stories(user_id,story_id) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM favorite_stories WHERE user_id=? AND story_id=?)",id,story,id,story);return Map.of("favorite",true);}
 @DeleteMapping("/favorites/{story}") public Object unfavorite(@PathVariable UUID story,Principal p){db.update("DELETE FROM favorite_stories WHERE user_id=? AND story_id=?",uid(p),story);return Map.of("favorite",false);}
 @GetMapping("/notifications")
 public Object notifications(Principal p){
  UUID id=uid(p);var rows=new ArrayList<Map<String,Object>>();
  rows.addAll(db.queryForList("SELECT CONCAT('wallet:',CAST(t.id AS VARCHAR)) id,'wallet' category,t.description title,CONCAT(CAST(t.coin_delta AS VARCHAR),' xu') subtitle,'/vi-xu' href,t.created_at FROM ledger_transactions t WHERE t.user_id=? ORDER BY t.created_at DESC LIMIT 100",id));
  rows.addAll(db.queryForList("SELECT CONCAT('chapter:',CAST(c.id AS VARCHAR)) id,'chapter' category,CONCAT(s.title,' · ',c.title) title,s.author_name subtitle,CONCAT('/doc/',CAST(c.id AS VARCHAR)) href,c.updated_at created_at FROM library_items l JOIN stories s ON s.id=l.story_id JOIN chapters c ON c.story_id=s.id WHERE l.user_id=? AND c.status='PUBLISHED' AND c.updated_at>=l.created_at ORDER BY c.updated_at DESC LIMIT 100",id));
  rows.addAll(db.queryForList("SELECT CONCAT('comment:',CAST(c.id AS VARCHAR)) id,'comment' category,CONCAT(a.display_name,' đã bình luận về ',s.title) title,c.body subtitle,CONCAT('/truyen/',s.slug) href,c.created_at FROM comments c JOIN stories s ON s.id=c.story_id JOIN app_users a ON a.id=c.user_id WHERE s.owner_id=? AND c.user_id<>? ORDER BY c.created_at DESC LIMIT 100",id,id));
  rows.addAll(db.queryForList("SELECT CONCAT('support:',CAST(t.id AS VARCHAR)) id,'system' category,CONCAT('Đã tiếp nhận: ',t.subject) title,'Yêu cầu hỗ trợ của bạn đã được lưu' subtitle,'/ho-tro' href,t.created_at FROM support_tickets t WHERE t.user_id=? ORDER BY t.created_at DESC LIMIT 50",id));
  rows.addAll(db.queryForList("SELECT CONCAT('follow:',CAST(f.user_id AS VARCHAR)) id,'follow' category,CONCAT(a.display_name,' đã bắt đầu theo dõi bạn') title,'Người theo dõi mới' subtitle,'/tai-khoan' href,f.created_at FROM author_follows f JOIN app_users a ON a.id=f.user_id WHERE f.author_id=? ORDER BY f.created_at DESC LIMIT 100",id));
  rows.addAll(db.queryForList("SELECT CONCAT('review:',CAST(r.id AS VARCHAR)) id,'review' category,CONCAT(s.title,' · ',r.title) title,CASE WHEN r.status='APPROVED' THEN 'Bản thảo đã được duyệt và công bố' ELSE 'Quản trị viên gửi nhận xét, vui lòng chỉnh sửa và gửi lại' END subtitle,CONCAT('/studio/phan-hoi/',CAST(c.id AS VARCHAR)) href,r.decided_at created_at FROM review_rounds r JOIN chapters c ON c.id=r.chapter_id JOIN stories s ON s.id=c.story_id WHERE s.owner_id=? AND r.decided_at IS NOT NULL ORDER BY r.decided_at DESC LIMIT 100",id));
  Set<String> read=new HashSet<>(db.queryForList("SELECT event_key FROM notification_reads WHERE user_id=?",String.class,id));
  rows.sort((a,b)->b.get("created_at").toString().compareTo(a.get("created_at").toString()));
  for(var row:rows)row.put("read",read.contains(row.get("id").toString()));
  return Map.of("data",rows.stream().limit(200).toList());
 }
 public record ReadInput(List<String> ids){}
 @PostMapping("/notifications/read") @Transactional
 public Object read(@RequestBody ReadInput body,Principal p){
  if(body.ids()==null||body.ids().size()>200||body.ids().stream().anyMatch(s->s==null||!s.matches("(wallet|chapter|comment|support|follow|review):[0-9a-fA-F-]{36}")))throw Problem.bad("Danh sách thông báo không hợp lệ.");
  UUID id=uid(p);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,id);
  for(String key:body.ids())db.update("INSERT INTO notification_reads(user_id,event_key) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM notification_reads WHERE user_id=? AND event_key=?)",id,key,id,key);
  return Map.of("ok",true);
 }
 public record TicketInput(String subject,String body,String category){}
 @PostMapping("/support") @Transactional
 public Object ticket(@RequestBody TicketInput body,Principal p){
  if(body.subject()==null||body.subject().strip().length()<5||body.subject().length()>180||body.body()==null||body.body().strip().length()<10||body.body().length()>1000||body.category()==null||!Set.of("general","account","reading","writing","payment","copyright","technical").contains(body.category()))throw Problem.bad("Kiểm tra tiêu đề (5–180 ký tự) và nội dung (10–1.000 ký tự).");
  UUID user=uid(p);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user);
  if(db.queryForObject("SELECT COUNT(*) FROM support_tickets WHERE user_id=? AND created_at>?",Long.class,user,java.sql.Timestamp.from(java.time.Instant.now().minusSeconds(3600)))>=5)throw new Problem(429,"RATE_LIMIT","Bạn đã gửi 5 yêu cầu trong giờ qua. Vui lòng chờ phản hồi.");
  UUID id=UUID.randomUUID();db.update("INSERT INTO support_tickets(id,user_id,subject,body,category) VALUES(?,?,?,?,?)",id,user,body.subject().strip(),body.body().strip(),body.category());return Map.of("id",id,"status","OPEN");
 }
 @GetMapping("/support") public Object tickets(Principal p){return Map.of("data",db.queryForList("SELECT id,subject,body,category,status,created_at FROM support_tickets WHERE user_id=? ORDER BY created_at DESC LIMIT 50",uid(p)));}
}
