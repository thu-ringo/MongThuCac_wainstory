package vn.chamtrang.publishing;
import java.util.*;import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1/author") public class PublicationController {
 private final PublicationService service;private final IdentityService users;public PublicationController(PublicationService service,IdentityService users){this.service=service;this.users=users;}
 @GetMapping("/chapters/{id}/publication") Object settings(@PathVariable UUID id,Principal p){return service.settings(id,users.profile(p.getName()));}
 @PutMapping("/chapters/{id}/publication") Object save(@PathVariable UUID id,Principal p,@RequestBody PublicationService.Settings in){service.settings(id,users.profile(p.getName()),in);return Map.of("ok",true);}
 @DeleteMapping("/chapters/{id}/publication/{release}") Object cancel(@PathVariable UUID id,@PathVariable UUID release,Principal p){service.cancel(id,users.profile(p.getName()),release);return Map.of("ok",true);}
 @PostMapping("/stories/{id}/volumes") Object add(@PathVariable UUID id,Principal p,@RequestBody PublicationService.Volume in){return Map.of("id",service.addVolume(id,users.profile(p.getName()),in));}
 @PutMapping("/stories/{id}/volumes/{volume}") Object edit(@PathVariable UUID id,@PathVariable UUID volume,Principal p,@RequestBody PublicationService.Volume in){service.editVolume(id,volume,users.profile(p.getName()),in);return Map.of("ok",true);}
 @DeleteMapping("/stories/{id}/volumes/{volume}") Object remove(@PathVariable UUID id,@PathVariable UUID volume,Principal p){service.deleteVolume(id,volume,users.profile(p.getName()));return Map.of("ok",true);}
}
