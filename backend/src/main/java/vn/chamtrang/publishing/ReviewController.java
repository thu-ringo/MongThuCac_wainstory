package vn.chamtrang.publishing;
import java.security.Principal;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class ReviewController {
 private final ReviewService reviews;private final IdentityService users;
 public ReviewController(ReviewService reviews,IdentityService users){this.reviews=reviews;this.users=users;}
 @GetMapping({"/admin/chapters/{id}/review-feedback","/author/chapters/{id}/review-feedback"}) public Object get(@PathVariable UUID id,@RequestParam(required=false)UUID round,Principal p){return reviews.feedback(id,round,users.profile(p.getName()));}
 @PostMapping("/admin/chapters/{id}/review-comments") public Object add(@PathVariable UUID id,@RequestBody ReviewService.CommentInput in,Principal p){return reviews.add(id,in,users.profile(p.getName()));}
 @DeleteMapping("/admin/chapters/{id}/review-comments/{comment}") public Object remove(@PathVariable UUID id,@PathVariable UUID comment,Principal p){return reviews.remove(id,comment,users.profile(p.getName()));}
 @PutMapping("/author/chapters/{id}/review-comments/{comment}/reply") public Object reply(@PathVariable UUID id,@PathVariable UUID comment,@RequestBody ReviewService.ReplyInput in,Principal p){return reviews.reply(id,comment,in,users.profile(p.getName()));}
}
