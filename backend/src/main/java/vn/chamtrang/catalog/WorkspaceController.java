package vn.chamtrang.catalog;

import java.security.Principal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.common.Problem;
import vn.chamtrang.identity.IdentityService;

@RestController
@RequestMapping("/api/v1")
public class WorkspaceController {
 private final JdbcTemplate db;
 private final CatalogService catalog;
 private final IdentityService users;
 public WorkspaceController(JdbcTemplate db,CatalogService catalog,IdentityService users){this.db=db;this.catalog=catalog;this.users=users;}
 @GetMapping("/stories/rankings")
 public Object rankings(@RequestParam(defaultValue="week") String period,@RequestParam(defaultValue="reads") String metric){
  if(!Set.of("week","month","all").contains(period)||!Set.of("reads","saves").contains(metric))throw Problem.bad("Bộ lọc xếp hạng không hợp lệ.");
  Instant since=period.equals("all")?Instant.parse("1970-01-01T00:00:00Z"):Instant.now().minusSeconds((period.equals("week")?7L:30L)*86400);
  String score=metric.equals("reads")?"(SELECT COUNT(DISTINCT CONCAT(CAST(e.session_id AS VARCHAR),':',CAST(e.chapter_id AS VARCHAR))) FROM reading_events e WHERE e.story_id=s.id AND e.event_type='READ_START' AND e.created_at>=?)":"(SELECT COUNT(*) FROM library_items l WHERE l.story_id=s.id AND l.created_at>=?)";
  var rows=db.queryForList("SELECT s.id,"+score+" score FROM stories s WHERE s.status='PUBLISHED' ORDER BY score DESC,s.updated_at DESC,s.id LIMIT 50",Timestamp.from(since));
  var result=new ArrayList<Map<String,Object>>();
  var stories=catalog.publicStories(rows.stream().map(row->(UUID)row.get("id")).toList());
  for(var row:rows){var story=stories.get(row.get("id"));if(story!=null)result.add(Map.of("story",story,"score",row.get("score")));}
  return Map.of("data",result,"period",period,"metric",metric);
 }
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 private CatalogService.Story owned(UUID id,Principal p){
  var user=users.profile(p.getName());var story=catalog.story(id.toString(),user);
  if(!story.ownerId().equals(user.id()))throw new Problem(403,"NOT_OWNER","Bạn chỉ chỉnh sửa tác phẩm của mình.");
  return story;
 }
 public record Notes(String characters,String privateNotes,int version){}
 @GetMapping("/author/stories/{id}/workspace") @Transactional
 public Notes notes(@PathVariable UUID id,Principal p){
  owned(id,p);
  var rows=db.query("SELECT * FROM author_story_notes WHERE story_id=?",(r,n)->new Notes(r.getString("characters_text"),r.getString("private_notes"),r.getInt("version")),id);
  return rows.isEmpty()?new Notes("","",0):rows.getFirst();
 }
 @PutMapping("/author/stories/{id}/workspace") @Transactional
 public Notes saveNotes(@PathVariable UUID id,@RequestBody Notes body,Principal p){
  owned(id,p);db.queryForObject("SELECT id FROM stories WHERE id=? FOR UPDATE",UUID.class,id);
  if(body.characters()==null||body.privateNotes()==null||body.characters().length()>20000||body.privateNotes().length()>20000)throw Problem.bad("Ghi chú tối đa 20.000 ký tự mỗi mục.");
  Notes current=notes(id,p);if(current.version()!=body.version())throw new Problem(409,"NOTES_CONFLICT","Ghi chú đã thay đổi. Hãy tải lại.");
  if(current.version()==0)db.update("INSERT INTO author_story_notes(story_id,characters_text,private_notes,version) VALUES(?,?,?,1)",id,body.characters(),body.privateNotes());
  else db.update("UPDATE author_story_notes SET characters_text=?,private_notes=?,version=version+1 WHERE story_id=?",body.characters(),body.privateNotes(),id);
  return notes(id,p);
 }
 public record StoryInput(String title,String synopsis,String genre,UUID coverId){}
 @PutMapping("/author/stories/{id}/information") @Transactional
 public Object storyInformation(@PathVariable UUID id,@RequestBody StoryInput body,Principal p){
  var story=owned(id,p);
  if(body.title()==null||body.title().strip().length()<3||body.title().length()>200||body.synopsis()==null||body.synopsis().length()<20||body.synopsis().length()>2000||!catalog.validGenre(body.genre()))throw Problem.bad("Kiểm tra tên truyện, giới thiệu và thể loại.");
  String cover=story.coverUrl();
  if(body.coverId()!=null)cover=db.query("SELECT file_name FROM cover_assets WHERE id=? AND owner_id=?",(r,n)->"/media/covers/"+r.getString(1),body.coverId(),uid(p)).stream().findFirst().orElseThrow(()->Problem.bad("Ảnh bìa không thuộc tài khoản."));
  db.update("UPDATE stories SET title=?,synopsis=?,genre=?,cover_url=?,search_text=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",body.title().strip(),body.synopsis().strip(),body.genre(),cover,CatalogService.fold(body.title()+" "+story.authorName()),id);
  return Map.of("data",catalog.story(id.toString(),users.profile(p.getName())));
 }
 @GetMapping("/me/dashboard")
 public Object dashboard(Principal p){
  UUID id=uid(p);
  var info=db.queryForMap("SELECT created_at FROM app_users WHERE id=?",id);
  long seconds=db.queryForObject("SELECT COALESCE(SUM(active_seconds),0) FROM reading_events WHERE user_id=?",Long.class,id);
  long read=db.queryForObject("SELECT COUNT(DISTINCT story_id) FROM reading_progress WHERE user_id=?",Long.class,id);
  long saved=db.queryForObject("SELECT COUNT(*) FROM library_items WHERE user_id=?",Long.class,id);
  long works=db.queryForObject("SELECT COUNT(*) FROM stories WHERE owner_id=?",Long.class,id);
  long comments=db.queryForObject("SELECT COUNT(*) FROM comments WHERE user_id=?",Long.class,id);
  var history=db.queryForList("SELECT s.title,s.slug,p.chapter_id,p.updated_at FROM reading_progress p JOIN stories s ON s.id=p.story_id WHERE p.user_id=? AND s.status='PUBLISHED' ORDER BY p.updated_at DESC LIMIT 50",id);
  var notes=db.queryForList("SELECT a.id,a.note,c.title chapter_title,c.id chapter_id,s.title story_title FROM annotations a JOIN chapters c ON c.id=a.chapter_id JOIN stories s ON s.id=c.story_id WHERE a.user_id=? AND a.deleted=FALSE ORDER BY a.created_at DESC LIMIT 50",id);
  return Map.of("joinedAt",info.get("created_at").toString(),"activeSeconds",seconds,"readStories",read,"following",db.queryForObject("SELECT COUNT(*) FROM author_follows WHERE user_id=?",Long.class,id),"savedStories",saved,"works",works,"comments",comments,"history",history,"notes",notes);
 }
}
