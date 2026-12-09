package vn.chamtrang.catalog;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1/ai")
public class SemanticSearchController {
 private final SemanticSearchService search;private final IdentityService users;
 public SemanticSearchController(SemanticSearchService search,IdentityService users){this.search=search;this.users=users;}
 public record Input(String query,String genre,boolean consent){}
 @PostMapping("/search") Object search(Principal principal,@RequestBody Input input){if(!input.consent())throw vn.chamtrang.common.Problem.bad("Cần đồng ý gửi mô tả tìm kiếm tới OpenAI.");return search.search(users.profile(principal.getName()).id(),input.query(),input.genre());}
}
