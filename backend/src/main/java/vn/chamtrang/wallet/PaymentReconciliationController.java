package vn.chamtrang.wallet;
import java.util.*;import java.security.Principal;import org.springframework.web.bind.annotation.*;import org.springframework.security.access.prepost.PreAuthorize;import org.springframework.transaction.annotation.Transactional;import vn.chamtrang.identity.IdentityService;
import static vn.chamtrang.wallet.TransactionAuthorization.data;
@RestController @RequestMapping("/api/v1/admin/payment-reconciliation") public class PaymentReconciliationController {
 private final PaymentReconciliation service;private final FinanceAuth auth;private final IdentityService users;
 public PaymentReconciliationController(PaymentReconciliation service,FinanceAuth auth,IdentityService users){this.service=service;this.auth=auth;this.users=users;}
 @GetMapping @PreAuthorize("@financeAccess.can(authentication,'VIEW')") Object queue(@RequestParam(defaultValue="0")int page){return service.queue(page);}
 public record Propose(String transactionId,UUID orderId,UUID evidenceId,String reason,String password){}
 @PostMapping @PreAuthorize("@financeAccess.can(authentication,'RECONCILE')") @Transactional Object propose(Principal p,@RequestBody Propose in){UUID user=users.profile(p.getName()).id();auth.bound(user,in.password(),"PAYMENT_PROPOSE",data("transactionId",in.transactionId(),"orderId",in.orderId(),"evidenceId",in.evidenceId(),"reason",in.reason()));return Map.of("id",service.propose(user,new PaymentReconciliation.Proposal(in.transactionId(),in.orderId(),in.evidenceId(),in.reason())));}
 public record Decision(int version,boolean approve,String reason,String password){}
 @PostMapping("/{id}") @PreAuthorize("@financeAccess.can(authentication,'RECONCILE') and @financeAccess.can(authentication,'APPROVE')") @Transactional Object decide(Principal p,@PathVariable UUID id,@RequestBody Decision in){UUID user=users.profile(p.getName()).id();auth.bound(user,in.password(),"PAYMENT_DECIDE",data("id",id,"version",in.version(),"approve",in.approve(),"reason",in.reason()));service.decide(user,id,in.version(),in.approve(),in.reason());return Map.of("ok",true);}
}
