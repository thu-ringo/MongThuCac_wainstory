package vn.chamtrang.wallet;

import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;

@RestController @RequestMapping("/api/v1/admin/finance-permissions")
public class FinancePermissionController {
 private final FinanceAccess access;private final FinanceAuth auth;private final IdentityService users;
 public FinancePermissionController(FinanceAccess access,FinanceAuth auth,IdentityService users){this.access=access;this.auth=auth;this.users=users;}
 @GetMapping("/me") Object me(Principal p){return access.mine(p.getName());}
 @GetMapping Object all(Principal p){return access.overview(p.getName());}
 public record Grant(List<String> permissions,String password){}
 @PutMapping("/{id}") Object change(Principal p,@PathVariable UUID id,@RequestBody Grant input){if(input.permissions()==null)throw vn.chamtrang.common.Problem.bad("Thiếu danh sách quyền.");auth.bound(users.profile(p.getName()).id(),input.password(),"FINANCE_GRANT",TransactionAuthorization.data("id",id,"permissions",String.join(",",new TreeSet<>(input.permissions()))));access.replace(p.getName(),id,input.permissions());return Map.of("ok",true);}
}
