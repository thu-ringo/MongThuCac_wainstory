package vn.chamtrang.identity;
import java.util.*;
import java.security.Principal;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.wallet.FinanceAuth;

@RestController @RequestMapping("/api/v1")
public class AccountSecurityController {
 private final IdentityService users;private final PasswordRecovery recovery;private final AccountSessions sessions;private final TotpService mfa;private final FinanceAuth passwords;private final SecurityRateLimiter limits;private final ClientAddress clients;
 public AccountSecurityController(IdentityService users,PasswordRecovery recovery,AccountSessions sessions,TotpService mfa,FinanceAuth passwords,SecurityRateLimiter limits,ClientAddress clients){this.users=users;this.recovery=recovery;this.sessions=sessions;this.mfa=mfa;this.passwords=passwords;this.limits=limits;this.clients=clients;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 public record Forgot(@Email @NotBlank @Size(max=254) String email){}
 public record Reset(@NotNull UUID challengeId,@Pattern(regexp="[0-9]{6}") @NotNull String otp,@NotBlank String password){}
 public record Change(String currentPassword,String newPassword,String code){}
 public record Factor(String password,String code){}
 @PostMapping("/auth/password/forgot") Object forgot(@Valid @RequestBody Forgot input,HttpServletRequest request){recovery.limit(input.email(),clients.get(request));return recovery.request(input.email());}
 @PostMapping("/auth/password/reset") Object reset(@Valid @RequestBody Reset input,HttpServletRequest request){limits.take("reset-verify-ip",clients.get(request),30,900);recovery.reset(input.challengeId(),input.otp(),input.password());return Map.of("ok",true,"message","Mật khẩu đã được đặt lại. Hãy đăng nhập bằng mật khẩu mới.");}
 @GetMapping("/me/security") Object status(Principal p){return mfa.status(uid(p));}
 @GetMapping("/me/sessions") Object list(Principal p,HttpServletRequest request){return sessions.list(uid(p),request.getSession(false));}
 @DeleteMapping("/me/sessions/{id}") Object revoke(Principal p,@PathVariable UUID id){sessions.revoke(uid(p),id);return Map.of("ok",true);}
 @PostMapping("/me/sessions/revoke-others") Object others(Principal p,HttpServletRequest request){sessions.revokeOthers(uid(p),request.getSession(false));return Map.of("ok",true);}
 @PostMapping("/me/security/password") Object change(Principal p,@RequestBody Change input,HttpServletRequest request){UUID user=uid(p);passwords.verify(user,input.currentPassword());if(mfa.enabled(user)){limits.take("mfa",user.toString(),8,900);mfa.verify(user,input.code());limits.clear("mfa",user.toString());}recovery.change(user,input.currentPassword(),input.newPassword());sessions.logout(request.getSession(false));SecurityContextHolder.clearContext();return Map.of("ok",true);}
 @PostMapping("/me/security/mfa/setup") Object setup(Principal p,@RequestBody Factor input){UUID user=uid(p);passwords.verify(user,input.password());limits.take("mfa-setup",user.toString(),5,900);return mfa.setup(user,p.getName());}
 @PostMapping("/me/security/mfa/confirm") Object confirm(Principal p,@RequestBody Factor input,HttpServletRequest request){UUID user=uid(p);passwords.verify(user,input.password());limits.take("mfa",user.toString(),8,900);var codes=mfa.confirm(user,input.code());limits.clear("mfa",user.toString());sessions.revokeOthers(user,request.getSession(false));return Map.of("ok",true,"recoveryCodes",codes);}
 @PostMapping("/me/security/mfa/disable") Object disable(Principal p,@RequestBody Factor input,HttpServletRequest request){UUID user=uid(p);passwords.verify(user,input.password());limits.take("mfa",user.toString(),8,900);mfa.disable(user,input.code());limits.clear("mfa",user.toString());sessions.logout(request.getSession(false));SecurityContextHolder.clearContext();return Map.of("ok",true);}
}
