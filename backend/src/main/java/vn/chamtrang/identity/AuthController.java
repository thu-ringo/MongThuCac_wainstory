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
 private final IdentityService users;private final AuthenticationManager auth;private final RegistrationService registration;private final LoginProtection loginProtection;private final AccountSessions sessions;private final TotpService mfa;private final SecurityRateLimiter limits;private final ClientAddress clients;
 public AuthController(IdentityService users,AuthenticationManager auth,RegistrationService registration,LoginProtection loginProtection,AccountSessions sessions,TotpService mfa,SecurityRateLimiter limits,ClientAddress clients){this.users=users;this.auth=auth;this.registration=registration;this.loginProtection=loginProtection;this.sessions=sessions;this.mfa=mfa;this.limits=limits;this.clients=clients;}
 public record Register(@Email @NotBlank String email,@NotBlank @Size(min=2,max=120) String displayName,@Size(min=10,max=72) @NotBlank String password){}
 public record Login(@NotBlank @Size(max=320) String email,@NotBlank @Size(max=72) String password,String code){}
 @GetMapping("/csrf") public Map<String,String> csrf(CsrfToken token){return Map.of("token",token.getToken());}
 @GetMapping("/me") public Object me(Principal principal){return principal==null?Map.of("user",Map.of()):Map.of("user",users.profile(principal.getName()));}
 @PostMapping({"/register","/register/request-otp"}) public Object register(@Valid @RequestBody Register body,HttpServletRequest request){return registration.request(body.email(),body.displayName(),body.password(),clients.get(request));}
 public record Verify(@NotNull java.util.UUID challengeId,@NotBlank @Pattern(regexp="[0-9]{6}")String otp){}
 @PostMapping("/register/verify") public Object verify(@Valid @RequestBody Verify body){return Map.of("user",registration.verify(body.challengeId(),body.otp()));}
 @PostMapping("/login") public Object login(@Valid @RequestBody Login body,HttpServletRequest request,HttpServletResponse response){
  loginProtection.reserve(body.email(),clients.get(request));
  if(body.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw new Problem(401,"INVALID_CREDENTIALS","Email hoặc mật khẩu chưa đúng.");
  try{var result=auth.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(body.email().toLowerCase().strip(),body.password()));var user=users.profile(result.getName());if(mfa.enabled(user.id())){if(body.code()==null||body.code().isBlank())throw new Problem(401,"MFA_REQUIRED","Nhập mã từ ứng dụng xác thực hoặc mã khôi phục.");limits.take("mfa",user.id().toString(),8,900);mfa.verify(user.id(),body.code());limits.clear("mfa",user.id().toString());}request.getSession(true);request.changeSessionId();sessions.track(result.getName(),body.password(),request);loginProtection.success(body.email(),clients.get(request));var context=SecurityContextHolder.createEmptyContext();context.setAuthentication(result);SecurityContextHolder.setContext(context);new HttpSessionSecurityContextRepository().saveContext(context,request,response);return Map.of("user",user);}
  catch(AuthenticationException e){throw new Problem(401,"INVALID_CREDENTIALS","Email hoặc mật khẩu chưa đúng.");}
 }
 @PostMapping("/logout") public Object logout(HttpServletRequest request){sessions.logout(request.getSession(false));SecurityContextHolder.clearContext();return Map.of("ok",true);}
}
