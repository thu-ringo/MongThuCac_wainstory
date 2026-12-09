package vn.chamtrang.catalog;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.common.Problem;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class StoryCommunityController {
 private final JdbcTemplate db;private final IdentityService users;private final CatalogService catalog;
 public StoryCommunityController(JdbcTemplate db,IdentityService users,CatalogService catalog){this.db=db;this.users=users;this.catalog=catalog;}
 @GetMapping("/stories/{id}/metrics")
 public Object metrics(@PathVariable UUID id,Principal p){var user=p==null?null:users.profile(p.getName());var s=catalog.story(id.toString(),user);var m=new LinkedHashMap<String,Object>(db.queryForMap("SELECT COUNT(*) rating_count,COALESCE(AVG(CAST(stars AS DOUBLE PRECISION)),0) rating FROM story_ratings WHERE story_id=?",id));m.put("reads",db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE story_id=? AND event_type='READ_START'",Long.class,id));m.put("saves",db.queryForObject("SELECT COUNT(*) FROM library_items WHERE story_id=?",Long.class,id));m.put("following",user!=null&&db.queryForObject("SELECT COUNT(*) FROM author_follows WHERE user_id=? AND author_id=?",Long.class,user.id(),s.ownerId())>0);m.put("myRating",user==null?0:db.queryForList("SELECT stars FROM story_ratings WHERE user_id=? AND story_id=?",Integer.class,user.id(),id).stream().findFirst().orElse(0));return m;}
 public record RatingInput(int stars){}
 @PostMapping("/stories/{id}/rating") @Transactional
 public Object rate(@PathVariable UUID id,@RequestBody RatingInput input,Principal p){var user=users.profile(p.getName());catalog.story(id.toString(),user);if(input.stars()<1||input.stars()>5)throw Problem.bad("Đánh giá từ 1 đến 5 sao.");db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());if(db.update("UPDATE story_ratings SET stars=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND story_id=?",input.stars(),user.id(),id)==0)db.update("INSERT INTO story_ratings(user_id,story_id,stars) VALUES(?,?,?)",user.id(),id,input.stars());return metrics(id,p);}
 @PostMapping("/me/following/{author}") @Transactional
 public Object follow(@PathVariable UUID author,Principal p){var user=users.profile(p.getName());if(author.equals(user.id()))throw Problem.bad("Bạn không thể theo dõi chính mình.");if(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE id=? AND role='USER'",Long.class,author)==0)throw Problem.missing();db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());db.update("INSERT INTO author_follows(user_id,author_id) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM author_follows WHERE user_id=? AND author_id=?)",user.id(),author,user.id(),author);return Map.of("following",true);}
 @DeleteMapping("/me/following/{author}") public Object unfollow(@PathVariable UUID author,Principal p){db.update("DELETE FROM author_follows WHERE user_id=? AND author_id=?",users.profile(p.getName()).id(),author);return Map.of("following",false);}
}
