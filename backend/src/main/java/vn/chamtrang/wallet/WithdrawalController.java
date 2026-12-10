package vn.chamtrang.wallet;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1") public class WithdrawalController {
 private final WithdrawalService service;private final IdentityService users;private final FinanceAuth auth;
 public WithdrawalController(WithdrawalService service,IdentityService users,FinanceAuth auth){this.service=service;this.users=users;this.auth=auth;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 public record Password(String password){} public record Bank(String bankCode,String holderName,String accountNumber,String password){} public record Request(UUID bankAccountId,long amountVnd,String password){}
 public record Action(long version,String action,String reason,String password){} public record Paid(long version,String reference,long amountVnd,UUID evidenceId,String password,String reason){}
 @GetMapping("/author/earnings/summary") Object summary(Principal p){return service.summary(uid(p));}
 @GetMapping("/author/bank-accounts") Object banks(Principal p){return Map.of("data",service.accounts(uid(p)));}
 @GetMapping("/author/withdrawals") Object history(Principal p){return Map.of("data",service.history(uid(p)));}
 @PostMapping("/author/bank-accounts") Object bank(Principal p,@RequestBody Bank b){UUID u=uid(p);auth.verify(u,b.password());return Map.of("id",service.account(u,b.bankCode(),b.holderName(),b.accountNumber()));}
 @PostMapping("/author/withdrawals") Object request(Principal p,@RequestHeader("Idempotency-Key")String key,@RequestBody Request r){UUID u=uid(p);auth.verify(u,r.password());return service.request(u,r.bankAccountId(),r.amountVnd(),key);}
 @PostMapping("/author/withdrawals/{id}/cancel") Object cancel(Principal p,@PathVariable UUID id,@RequestBody Action a){UUID u=uid(p);auth.verify(u,a.password());service.action(u,id,a.version(),"CANCEL","Tác giả hủy trước khi duyệt",false);return Map.of("ok",true);}
 @GetMapping("/admin/finance") Object admin(){return service.admin();}
 @PostMapping("/admin/finance/bank-accounts/{id}/reveal") Object reveal(Principal p,@PathVariable UUID id,@RequestBody Password a){UUID u=uid(p);auth.verify(u,a.password());return Map.of("accountNumber",service.reveal(u,id));}
 @PostMapping("/admin/finance/bank-accounts/{id}/verify") Object verify(Principal p,@PathVariable UUID id,@RequestBody Password a){UUID u=uid(p);auth.verify(u,a.password());service.verifyBank(u,id);return Map.of("ok",true);}
 @PostMapping("/admin/finance/withdrawals/{id}/action") Object action(Principal p,@PathVariable UUID id,@RequestBody Action a){UUID u=uid(p);auth.verify(u,a.password());service.action(u,id,a.version(),a.action(),a.reason(),true);return Map.of("ok",true);}
 @PostMapping("/admin/finance/evidence") Object upload(Principal p,@RequestPart("file")MultipartFile file,@RequestParam String password){UUID u=uid(p);auth.verify(u,password);return Map.of("id",service.evidence(u,file));}
 @GetMapping("/admin/finance/evidence/{id}") ResponseEntity<byte[]> evidence(@PathVariable UUID id){return ResponseEntity.ok().header("Cache-Control","no-store").header("Content-Disposition","attachment; filename=\"chung-tu.png\"").contentType(MediaType.IMAGE_PNG).body(service.evidence(id));}
 @PostMapping("/admin/finance/withdrawals/{id}/resolve-failed") Object failed(Principal p,@PathVariable UUID id,@RequestBody Paid a){UUID u=uid(p);auth.verify(u,a.password());if(a.amountVnd()!=0)throw vn.chamtrang.common.Problem.bad("Tra soát thất bại chỉ chấp nhận số tiền thực chi bằng 0.");service.resolveFailed(u,id,a.version(),a.reference(),a.evidenceId(),a.reason());return Map.of("ok",true);}
 @PostMapping("/admin/finance/withdrawals/{id}/confirm") Object paid(Principal p,@PathVariable UUID id,@RequestBody Paid a){UUID u=uid(p);auth.verify(u,a.password());service.paid(u,id,a.version(),a.reference(),a.amountVnd(),a.evidenceId());return Map.of("ok",true);}
}
