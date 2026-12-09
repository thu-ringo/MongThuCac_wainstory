package vn.chamtrang.identity;
import java.security.Principal;
import java.util.Map;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.authentication.*;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.*;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.common.Problem;
@RestController @RequestMapping("/api/v1/auth")
public class AuthController {
 private final IdentityService users;private final AuthenticationManager auth;private final RegistrationService registration;private final LoginProtection loginProtection;
 public AuthController(IdentityService users,AuthenticationManager auth,RegistrationService registration,LoginProtection loginProtection){this.users=users;this.auth=auth;this.registration=registration;this.loginProtection=loginProtection;}
 public record Register(@Email @NotBlank String email,@NotBlank @Size(min=2,max=120) String displayName,@Size(min=10,max=72) @NotBlank String password){}
 public record Login(@NotBlank String email,@NotBlank String password){}
 @GetMapping("/csrf") public Map<String,String> csrf(CsrfToken token){return Map.of("token",token.getToken());}
 @GetMapping("/me") public Object me(Principal principal){return principal==null?Map.of("user",Map.of()):Map.of("user",users.profile(principal.getName()));}
 @PostMapping({"/register","/register/request-otp"}) public Object register(@Valid @RequestBody Register body,HttpServletRequest request){return registration.request(body.email(),body.displayName(),body.password(),request.getRemoteAddr());}
 public record Verify(@NotNull java.util.UUID challengeId,@NotBlank @Pattern(regexp="[0-9]{6}")String otp){}
 @PostMapping("/register/verify") public Object verify(@Valid @RequestBody Verify body){return Map.of("user",registration.verify(body.challengeId(),body.otp()));}
 @PostMapping("/login") public Object login(@Valid @RequestBody Login body,HttpServletRequest request,HttpServletResponse response){
  loginProtection.reserve(body.email(),request.getRemoteAddr());
  try{var result=auth.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(body.email().toLowerCase().strip(),body.password()));loginProtection.success(body.email(),request.getRemoteAddr());request.getSession(true);request.changeSessionId();var context=SecurityContextHolder.createEmptyContext();context.setAuthentication(result);SecurityContextHolder.setContext(context);new HttpSessionSecurityContextRepository().saveContext(context,request,response);return Map.of("user",users.profile(result.getName()));}
  catch(AuthenticationException e){throw new Problem(401,"INVALID_CREDENTIALS","Email hoặc mật khẩu chưa đúng.");}
 }
 @PostMapping("/logout") public Object logout(HttpServletRequest request){if(request.getSession(false)!=null)request.getSession(false).invalidate();SecurityContextHolder.clearContext();return Map.of("ok",true);}
}
