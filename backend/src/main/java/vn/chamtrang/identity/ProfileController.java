package vn.chamtrang.identity;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/me/profile")
public class ProfileController {
 private final ProfileService profiles;
 public ProfileController(ProfileService profiles){this.profiles=profiles;}
 @GetMapping Object get(Principal principal){return profiles.get(principal.getName());}
 @PutMapping Object update(Principal principal,@RequestBody ProfileService.Input input){return profiles.update(principal.getName(),input);}
}
