package vn.chamtrang.reading;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1/ai")
public class AiController {
 private final AiService ai;private final IdentityService users;
 public AiController(AiService ai,IdentityService users){this.ai=ai;this.users=users;}
 @GetMapping("/status") Object status(){return ai.status();}
 @PostMapping("/ask") Object ask(Principal p,@RequestBody AiService.Input input){return ai.ask(users.profile(p.getName()),input);}
}
