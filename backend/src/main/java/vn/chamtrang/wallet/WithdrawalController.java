package vn.chamtrang.wallet;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import vn.chamtrang.identity.IdentityService;
import static vn.chamtrang.wallet.TransactionAuthorization.data;
@RestController @RequestMapping("/api/v1") public class WithdrawalController {
 private final WithdrawalService service;private final IdentityService users;private final FinanceAuth auth;private final FinanceAccess access;
 public WithdrawalController(WithdrawalService service,IdentityService users,FinanceAuth auth,FinanceAccess access){this.service=service;this.users=users;this.auth=auth;this.access=access;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 public record Password(String password){} public record Bank(String bankCode,String holderName,String accountNumber,String password){} public record Request(UUID bankAccountId,long amountVnd,String password){}
 public record Action(long version,String action,String reason,String password){} public record Paid(long version,String reference,long amountVnd,UUID evidenceId,String password,String reason){}
 @GetMapping("/author/earnings/summary") Object summary(Principal p){return service.summary(uid(p));}
 @GetMapping("/author/bank-accounts") Object banks(Principal p){return Map.of("data",service.accounts(uid(p)));}
 @GetMapping("/author/withdrawals") Object history(Principal p){return Map.of("data",service.history(uid(p)));}
 @PostMapping("/author/bank-accounts") Object bank(Principal p,@RequestBody Bank b){UUID u=uid(p);auth.bound(u,b.password(),"BANK_ADD",data("bankCode",b.bankCode(),"holderName",b.holderName(),"accountNumber",b.accountNumber()));return Map.of("id",service.account(u,b.bankCode(),b.holderName(),b.accountNumber()));}
 @PostMapping("/author/withdrawals") Object request(Principal p,@RequestHeader("Idempotency-Key")String key,@RequestBody Request r){UUID u=uid(p);auth.bound(u,r.password(),"WITHDRAW_REQUEST",data("bankAccountId",r.bankAccountId(),"amountVnd",r.amountVnd(),"idempotencyKey",key));return service.request(u,r.bankAccountId(),r.amountVnd(),key);}
 @PostMapping("/author/withdrawals/{id}/cancel") Object cancel(Principal p,@PathVariable UUID id,@RequestBody Action a){UUID u=uid(p);auth.bound(u,a.password(),"WITHDRAW_CANCEL",data("id",id,"version",a.version()));service.action(u,id,a.version(),"CANCEL","Tác giả hủy trước khi duyệt",false);return Map.of("ok",true);}
 @GetMapping("/admin/finance") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") Object admin(Principal p){var result=new LinkedHashMap<String,Object>(service.admin());result.put("permissions",access.permissions(p.getName()));return result;}
 @PostMapping("/admin/finance/bank-accounts/{id}/reveal") @PreAuthorize("@financeAccess.can(authentication, 'EXECUTE') or @financeAccess.can(authentication, 'VERIFY_BANK')") Object reveal(Principal p,@PathVariable UUID id,@RequestBody Password a){UUID u=uid(p);auth.bound(u,a.password(),"BANK_REVEAL",data("id",id));return Map.of("accountNumber",service.reveal(u,id));}
 @PostMapping("/admin/finance/bank-accounts/{id}/verify") @PreAuthorize("@financeAccess.can(authentication, 'VERIFY_BANK')") Object verify(Principal p,@PathVariable UUID id,@RequestBody Password a){UUID u=uid(p);auth.bound(u,a.password(),"BANK_VERIFY",data("id",id));service.verifyBank(u,id);return Map.of("ok",true);}
 @PostMapping("/admin/finance/withdrawals/{id}/action") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") Object action(Principal p,@PathVariable UUID id,@RequestBody Action a){UUID u=uid(p);String permission=Set.of("APPROVE","REJECT").contains(a.action()==null?"":a.action())?"APPROVE":"EXECUTE";if(!access.allowed(p.getName(),permission))throw new vn.chamtrang.common.Problem(403,"FINANCE_PERMISSION_REQUIRED","Bạn chưa được cấp quyền thực hiện nghiệp vụ tài chính này.");auth.bound(u,a.password(),"WITHDRAW_ACTION",data("id",id,"version",a.version(),"action",a.action(),"reason",a.reason()));service.action(u,id,a.version(),a.action(),a.reason(),true);return Map.of("ok",true);}
 @PostMapping("/admin/finance/evidence") @PreAuthorize("@financeAccess.can(authentication, 'RECONCILE')") Object upload(Principal p,@RequestPart("file")MultipartFile file,@RequestParam String password){UUID u=uid(p);auth.verify(u,password);return Map.of("id",service.evidence(u,file));}
 @GetMapping("/admin/finance/evidence/{id}") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") ResponseEntity<byte[]> evidence(@PathVariable UUID id){return ResponseEntity.ok().header("Cache-Control","no-store").header("Content-Disposition","attachment; filename=\"chung-tu.png\"").contentType(MediaType.IMAGE_PNG).body(service.evidence(id));}
 @PostMapping("/admin/finance/withdrawals/{id}/resolve-failed") @PreAuthorize("@financeAccess.can(authentication, 'RECONCILE')") Object failed(Principal p,@PathVariable UUID id,@RequestBody Paid a){UUID u=uid(p);auth.bound(u,a.password(),"PAYOUT_FAILED",data("id",id,"version",a.version(),"reference",a.reference(),"amountVnd",a.amountVnd(),"evidenceId",a.evidenceId(),"reason",a.reason()));if(a.amountVnd()!=0)throw vn.chamtrang.common.Problem.bad("Tra soát thất bại chỉ chấp nhận số tiền thực chi bằng 0.");service.resolveFailed(u,id,a.version(),a.reference(),a.evidenceId(),a.reason());return Map.of("ok",true);}
 @PostMapping("/admin/finance/withdrawals/{id}/confirm") @PreAuthorize("@financeAccess.can(authentication, 'RECONCILE')") Object paid(Principal p,@PathVariable UUID id,@RequestBody Paid a){UUID u=uid(p);auth.bound(u,a.password(),"PAYOUT_CONFIRM",data("id",id,"version",a.version(),"reference",a.reference(),"amountVnd",a.amountVnd(),"evidenceId",a.evidenceId()));service.paid(u,id,a.version(),a.reference(),a.amountVnd(),a.evidenceId());return Map.of("ok",true);}
}
