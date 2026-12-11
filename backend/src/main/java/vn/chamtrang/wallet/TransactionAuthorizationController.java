package vn.chamtrang.wallet;
import java.util.*;
import java.security.Principal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1/me/transaction-authorizations")
public class TransactionAuthorizationController {
 private final TransactionAuthorization service;private final IdentityService users;private final FinanceAuth passwords;
 public TransactionAuthorizationController(TransactionAuthorization service,IdentityService users,FinanceAuth passwords){this.service=service;this.users=users;this.passwords=passwords;}
 public record Input(String intent,Map<String,String> data,String password,String code){}
 @PostMapping("/preview") Object preview(Principal p,@RequestBody Input in){return service.preview(users.profile(p.getName()).id(),p.getName(),in.intent(),in.data());}
 @PostMapping Object issue(Principal p,@RequestBody Input in,HttpServletRequest request){UUID user=users.profile(p.getName()).id();passwords.verify(user,in.password());return service.issue(user,p.getName(),in.intent(),in.data(),in.code(),request);}
}
