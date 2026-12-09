package vn.chamtrang.catalog;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class CatalogController {
 private final CatalogService catalog;private final IdentityService users;
 public CatalogController(CatalogService catalog,IdentityService users){this.catalog=catalog;this.users=users;}
 private IdentityService.Profile user(Principal p){return p==null?null:users.profile(p.getName());}
 @GetMapping("/stories") Object stories(@RequestParam(defaultValue="")String q,@RequestParam(defaultValue="")String genre,@RequestParam(defaultValue="0")int page,@RequestParam(defaultValue="24")int size){return Map.of("data",catalog.list(q,genre,page,size),"page",page,"size",size);}
 @GetMapping("/stories/discover") Object discover(@RequestParam(defaultValue="")String q,@RequestParam(defaultValue="")String genre,@RequestParam(defaultValue="all")String price,@RequestParam(defaultValue="all")String length,@RequestParam(defaultValue="updated")String sort,@RequestParam(defaultValue="0")int page){return catalog.discover(q,genre,price,length,sort,page);}
 @GetMapping("/stories/{id}") Object story(@PathVariable String id,Principal p){var s=catalog.story(id,user(p));Map<String,Object> out=new LinkedHashMap<>();out.put("data",s);out.put("saved",p!=null&&catalog.saved(user(p).id(),s.id()));return out;}
 @GetMapping("/stories/{id}/chapters") Object chapters(@PathVariable String id,Principal p){var u=user(p);return Map.of("data",catalog.chapters(catalog.story(id,u),u));}
 @GetMapping("/chapters/{id}/content") Object content(@PathVariable UUID id,Principal p){return Map.of("data",catalog.content(id,user(p)));}
 @GetMapping("/chapters/{id}") Object chapter(@PathVariable UUID id,Principal p){return Map.of("data",catalog.chapter(id,user(p)));}
 @GetMapping("/me/library") Object library(Principal p){return Map.of("data",catalog.library(user(p).id()));}
 @PostMapping("/me/library/{story}") Object save(@PathVariable UUID story,Principal p){catalog.save(user(p).id(),story,true);return Map.of("saved",true);}
 @DeleteMapping("/me/library/{story}") Object remove(@PathVariable UUID story,Principal p){catalog.save(user(p).id(),story,false);return Map.of("saved",false);}
}
