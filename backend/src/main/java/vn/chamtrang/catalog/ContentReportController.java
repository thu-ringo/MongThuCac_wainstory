package vn.chamtrang.catalog;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class ContentReportController {
 private final ContentReportService service;private final IdentityService users;
 public ContentReportController(ContentReportService service,IdentityService users){this.service=service;this.users=users;}
 @PostMapping("/me/reports") Object create(Principal p,@RequestBody ContentReportService.Input in){return Map.of("id",service.create(users.profile(p.getName()),in));}
 @GetMapping("/me/reports") Object mine(Principal p){return service.mine(users.profile(p.getName()).id());}
 @GetMapping("/admin/reports") Object queue(@RequestParam(defaultValue="all")String status,@RequestParam(defaultValue="0")int page){return service.queue(status,page);}
 public record Resolution(int version,String status,String resolution,String action){}
 @PutMapping("/admin/reports/{id}") Object resolve(Principal p,@PathVariable UUID id,@RequestBody Resolution in){service.resolve(id,users.profile(p.getName()),in.version(),in.status(),in.resolution(),in.action());return Map.of("ok",true);}
}
