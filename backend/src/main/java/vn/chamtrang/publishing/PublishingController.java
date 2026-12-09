package vn.chamtrang.publishing;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.catalog.CatalogService;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class PublishingController {
 private final PublishingService publishing;private final CatalogService catalog;private final IdentityService users;
 public PublishingController(PublishingService p,CatalogService c,IdentityService u){publishing=p;catalog=c;users=u;}
 private IdentityService.Profile user(Principal p){return users.profile(p.getName());}
 @GetMapping("/author/stories") Object mine(Principal p){return Map.of("data",catalog.owned(user(p).id()));}
 @PostMapping("/author/stories") Object create(Principal p,@RequestBody PublishingService.StoryInput in){return Map.of("data",publishing.create(user(p),in));}
 @PostMapping("/author/stories/{id}/chapters") Object chapter(@PathVariable UUID id,Principal p){return Map.of("id",publishing.addChapter(id,user(p)));}
 @GetMapping("/author/chapters/{id}/draft") Object draft(@PathVariable UUID id,Principal p){return publishing.draft(id,user(p));}
 @PutMapping("/author/chapters/{id}/draft") Object save(@PathVariable UUID id,Principal p,@RequestBody PublishingService.DraftInput in){return publishing.saveDraft(id,user(p),in);}
 @PostMapping("/author/chapters/{id}/submit") Object submit(@PathVariable UUID id,Principal p){publishing.submit(id,user(p));return Map.of("submitted",true);}
 @GetMapping("/admin/reviews") Object queue(){return Map.of("data",publishing.queue());}
 public record Decision(boolean approve,String note,UUID reviewRoundId){}
 @PostMapping("/admin/chapters/{id}/decision") Object decide(@PathVariable UUID id,Principal p,@RequestBody Decision in){if(in.reviewRoundId()==null)throw vn.chamtrang.common.Problem.bad("Thiếu mã lượt duyệt. Hãy tải lại bản thảo.");publishing.decide(id,user(p),in.approve(),in.note(),in.reviewRoundId());return Map.of("ok",true);}
}
