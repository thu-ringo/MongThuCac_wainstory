package vn.chamtrang.reading;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class ReadingController {
 private final ReadingService reading;private final IdentityService users;
 public ReadingController(ReadingService reading,IdentityService users){this.reading=reading;this.users=users;}
 @GetMapping("/me/annotations") Object notes(Principal p,@RequestParam UUID chapterId){return Map.of("data",reading.notes(users.profile(p.getName()).id(),chapterId));}
 @PostMapping("/me/annotations") Object note(Principal p,@RequestBody ReadingService.NoteInput input){return Map.of("data",reading.note(users.profile(p.getName()),input));}
 @DeleteMapping("/me/annotations/{id}") Object delete(Principal p,@PathVariable UUID id){reading.delete(users.profile(p.getName()).id(),id);return Map.of("deleted",true);}
 @GetMapping("/me/progress/{story}") Object progress(Principal p,@PathVariable UUID story){return reading.progress(users.profile(p.getName()).id(),story);}
 @PutMapping("/me/progress/{story}") Object progress(Principal p,@PathVariable UUID story,@RequestBody ReadingService.ProgressInput input){return reading.saveProgress(users.profile(p.getName()),story,input);}
 @GetMapping("/stories/{id}/comments") Object comments(@PathVariable UUID id){return Map.of("data",reading.comments(id),"total",reading.commentCount(id));}
 public record CommentInput(String body){}
 @PostMapping("/stories/{id}/comments") Object comment(Principal p,@PathVariable UUID id,@RequestBody CommentInput input){reading.comment(users.profile(p.getName()),id,input.body());return Map.of("ok",true);}
}
