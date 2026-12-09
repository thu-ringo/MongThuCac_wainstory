package vn.chamtrang.reading;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class TrackingController {
 private final TrackingService tracking;private final IdentityService users;
 public TrackingController(TrackingService tracking,IdentityService users){this.tracking=tracking;this.users=users;}
 @PostMapping("/tracking/events") Object event(@RequestBody TrackingService.Event event,Principal p){tracking.accept(event,p==null?null:users.profile(p.getName()));return Map.of("accepted",true);}
 @GetMapping("/admin/analytics") Object admin(Principal p){return tracking.analytics(users.profile(p.getName()));}
 @GetMapping("/author/analytics") Object author(Principal p){return tracking.analytics(users.profile(p.getName()));}
 @DeleteMapping("/me/tracking") Object erase(Principal p){tracking.erase(users.profile(p.getName()).id());return Map.of("deleted",true);}
 @GetMapping("/me/recommendations") Object recommendations(Principal p){return Map.of("data",tracking.recommended(users.profile(p.getName())),"method","reading-interest");}
}
