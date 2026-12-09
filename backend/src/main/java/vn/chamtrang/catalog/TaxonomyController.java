package vn.chamtrang.catalog;
import java.security.Principal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.common.Problem;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class TaxonomyController {
 private final JdbcTemplate db;private final IdentityService users;
 public TaxonomyController(JdbcTemplate db,IdentityService users){this.db=db;this.users=users;}
 @GetMapping("/stories/taxonomy") public Object taxonomy(){
  var genres=new TreeSet<>(vn.chamtrang.identity.ProfileService.GENRES);genres.addAll(db.queryForList("SELECT name FROM catalog_taxonomy WHERE kind='GENRE'",String.class));
  return Map.of("genres",genres,"data",db.queryForList("SELECT t.*,(SELECT COUNT(*) FROM stories s WHERE s.genre=t.name AND t.kind='GENRE') total FROM catalog_taxonomy t ORDER BY t.kind,t.name"));
 }
 public record Input(UUID id,String kind,String name,String description,String icon,String color,int version){}
 @PostMapping("/admin/taxonomy") @Transactional public Object save(@RequestBody Input in,Principal p){
  if(in.kind()==null||!Set.of("GENRE","TAG").contains(in.kind())||in.name()==null||in.name().strip().isEmpty()||in.name().length()>80||in.description()==null||in.description().length()>1000||in.icon()==null||!Set.of("book","heart","feather","moon").contains(in.icon())||in.color()==null||!in.color().matches("#[0-9a-fA-F]{6}"))throw Problem.bad("Kiểm tra thông tin thể loại hoặc thẻ.");
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,users.profile(p.getName()).id());
  UUID id=in.id()==null?UUID.randomUUID():in.id();
  if(db.queryForObject("SELECT COUNT(*) FROM catalog_taxonomy WHERE kind=? AND name=? AND id<>?",Long.class,in.kind(),in.name().strip(),id)>0)throw Problem.bad("Tên này đã tồn tại.");
  if(in.id()==null)db.update("INSERT INTO catalog_taxonomy(id,kind,name,description,icon,color) VALUES(?,?,?,?,?,?)",id,in.kind(),in.name().strip(),in.description(),in.icon(),in.color());
  else {
   var old=db.queryForList("SELECT * FROM catalog_taxonomy WHERE id=? FOR UPDATE",id).stream().findFirst().orElseThrow(Problem::missing);
   if(!old.get("kind").equals(in.kind()))throw Problem.bad("Không thể đổi loại danh mục.");
   if(!old.get("name").equals(in.name().strip())&&db.queryForObject("SELECT COUNT(*) FROM stories WHERE genre=?",Long.class,old.get("name"))>0)throw Problem.bad("Thể loại đã được sử dụng. Chỉ chỉnh sửa mô tả, biểu tượng và màu.");
   if(db.update("UPDATE catalog_taxonomy SET name=?,description=?,icon=?,color=?,version=version+1 WHERE id=? AND version=?",in.name().strip(),in.description(),in.icon(),in.color(),id,in.version())==0)throw new Problem(409,"CONFLICT","Danh mục đã thay đổi. Hãy tải lại.");
  }
  db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),users.profile(p.getName()).id(),"TAXONOMY",id,in.name().strip());return taxonomy();
 }
}
