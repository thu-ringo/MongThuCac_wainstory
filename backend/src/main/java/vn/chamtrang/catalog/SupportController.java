package vn.chamtrang.catalog;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.*;
@RestController @RequestMapping("/api/v1")
public class SupportController {
 private final SupportService service;private final IdentityService users;private final SecurityRateLimiter limits;
 public SupportController(SupportService service,IdentityService users,SecurityRateLimiter limits){this.service=service;this.users=users;this.limits=limits;}
 public record Ticket(String subject,String body,String category){}public record Reply(String body,UUID mutationId,int version){}public record State(int version,String status,UUID assignedTo){}
 @GetMapping("/me/support") Object mine(Principal p){return service.mine(users.profile(p.getName()).id());}
 @PostMapping("/me/support") Object create(Principal p,@RequestBody Ticket in){return Map.of("id",service.create(users.profile(p.getName()),in.subject(),in.body(),in.category()),"status","OPEN");}
 @GetMapping({"/me/support/{id}","/admin/support/{id}"}) Object detail(Principal p,@PathVariable UUID id){return service.detail(id,users.profile(p.getName()));}
 @PostMapping({"/me/support/{id}/messages","/admin/support/{id}/messages"}) Object reply(Principal p,@PathVariable UUID id,@RequestBody Reply in){var user=users.profile(p.getName());limits.take("support-reply",user.id().toString(),30,600);return Map.of("id",service.reply(id,user,in.body(),in.mutationId(),in.version()));}
 @GetMapping("/admin/support") Object queue(@RequestParam(defaultValue="all")String status,@RequestParam(defaultValue="0")int page){return service.queue(status,page);}
 @PutMapping("/admin/support/{id}") Object state(Principal p,@PathVariable UUID id,@RequestBody State in){service.update(id,users.profile(p.getName()),in.version(),in.status(),in.assignedTo());return Map.of("ok",true);}
}
