package vn.chamtrang.reading;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.*;
@RestController @RequestMapping("/api/v1/stories/{story}/comments")
public class CommentController {
 private final CommentService service;private final IdentityService users;private final SecurityRateLimiter limits;
 public CommentController(CommentService service,IdentityService users,SecurityRateLimiter limits){this.service=service;this.users=users;this.limits=limits;}
 public record Input(String body,UUID parentId,UUID mutationId){}
 @GetMapping Object page(@PathVariable UUID story,Principal p,@RequestParam(required=false)UUID parentId,@RequestParam(required=false)UUID before){return service.page(story,p==null?null:users.profile(p.getName()),parentId,before);}
 @PostMapping Object add(@PathVariable UUID story,Principal p,@RequestBody Input in){var user=users.profile(p.getName());limits.take("comment-write",user.id().toString(),30,600);UUID id=service.add(user,story,in.body(),in.parentId(),in.mutationId()==null?UUID.randomUUID():in.mutationId());return Map.of("ok",true,"id",id);}
 @PostMapping("/{id}/like") Object like(@PathVariable UUID story,@PathVariable UUID id,Principal p){return service.like(users.profile(p.getName()),story,id,true);}
 @DeleteMapping("/{id}/like") Object unlike(@PathVariable UUID story,@PathVariable UUID id,Principal p){return service.like(users.profile(p.getName()),story,id,false);}
 @DeleteMapping("/{id}") Object remove(@PathVariable UUID story,@PathVariable UUID id,Principal p){service.remove(users.profile(p.getName()),story,id);return Map.of("ok",true);}
}
