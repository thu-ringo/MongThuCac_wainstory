package vn.chamtrang.wallet;
import java.util.*;
import java.security.Principal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
import vn.chamtrang.common.Problem;
import static vn.chamtrang.wallet.TransactionAuthorization.data;

@RestController @RequestMapping("/api/v1")
public class RefundController {
 private final RefundService service;private final IdentityService users;private final FinanceAuth auth;private final FinanceAccess access;private final JdbcTemplate db;
 public RefundController(RefundService service,IdentityService users,FinanceAuth auth,FinanceAccess access,JdbcTemplate db){this.service=service;this.users=users;this.auth=auth;this.access=access;this.db=db;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 public record Request(UUID topupOrderId,UUID bankAccountId,long coins,String reason,String password){}
 public record Action(long version,String action,String reason,String password){}
 public record Paid(long version,String reference,long amountVnd,UUID evidenceId,boolean failed,String reason,String password){}
 public record Chapter(String reason,String password){}
 @GetMapping("/me/refunds") Object mine(Principal p){return service.mine(uid(p));}
 @PostMapping("/me/refunds") Object request(Principal p,@RequestHeader("Idempotency-Key")String key,@RequestBody Request in){UUID user=uid(p);auth.bound(user,in.password(),"REFUND_REQUEST",data("topupOrderId",in.topupOrderId(),"bankAccountId",in.bankAccountId(),"coins",in.coins(),"reason",in.reason(),"idempotencyKey",key));return service.request(user,in.topupOrderId(),in.bankAccountId(),in.coins(),in.reason(),key);}
 @PostMapping("/me/refunds/{id}/cancel") Object cancel(Principal p,@PathVariable UUID id,@RequestBody Action in){UUID user=uid(p);auth.bound(user,in.password(),"REFUND_CANCEL",data("id",id,"version",in.version()));service.action(user,id,in.version(),"CANCEL","Người dùng hủy trước khi duyệt",false);return Map.of("ok",true);}
 @GetMapping("/admin/refunds") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") Object admin(){return service.admin();}
 @GetMapping("/admin/refunds/unlocks/{id}") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") Object purchase(@PathVariable UUID id){return db.queryForList("SELECT x.id,x.price_paid,x.refunded_at,x.created_at,b.display_name buyer,s.title story_title,c.title chapter_title,a.display_name author,e.environment,e.author_vnd,e.platform_vnd FROM chapter_unlocks x JOIN app_users b ON b.id=x.user_id JOIN chapters c ON c.id=x.chapter_id JOIN stories s ON s.id=c.story_id JOIN app_users a ON a.id=s.owner_id JOIN author_earnings e ON e.unlock_id=x.id WHERE x.id=?",id).stream().findFirst().orElseThrow(Problem::missing);}
 @PostMapping("/admin/refunds/{id}/action") @PreAuthorize("@financeAccess.can(authentication, 'VIEW')") Object action(Principal p,@PathVariable UUID id,@RequestBody Action in){String permission=Set.of("APPROVE","REJECT").contains(in.action()==null?"":in.action())?"APPROVE":"EXECUTE";if(!access.allowed(p.getName(),permission))throw new Problem(403,"FINANCE_PERMISSION_REQUIRED","Bạn chưa có quyền thực hiện nghiệp vụ này.");UUID user=uid(p);auth.bound(user,in.password(),"REFUND_ACTION",data("id",id,"version",in.version(),"action",in.action(),"reason",in.reason()));service.action(user,id,in.version(),in.action(),in.reason(),true);return Map.of("ok",true);}
 @PostMapping("/admin/refunds/{id}/reconcile") @PreAuthorize("@financeAccess.can(authentication, 'RECONCILE')") Object paid(Principal p,@PathVariable UUID id,@RequestBody Paid in){UUID user=uid(p);auth.bound(user,in.password(),"REFUND_RECONCILE",data("id",id,"version",in.version(),"reference",in.reference(),"amountVnd",in.amountVnd(),"evidenceId",in.evidenceId(),"failed",in.failed(),"reason",in.reason()));service.reconcile(user,id,in.version(),in.reference(),in.amountVnd(),in.evidenceId(),in.failed(),in.reason());return Map.of("ok",true);}
 @PostMapping("/admin/refunds/unlocks/{id}") @PreAuthorize("@financeAccess.can(authentication, 'RECONCILE') and @financeAccess.can(authentication, 'APPROVE')") Object reverse(Principal p,@PathVariable UUID id,@RequestBody Chapter in){UUID user=uid(p);auth.bound(user,in.password(),"CHAPTER_REFUND",data("id",id,"reason",in.reason()));return service.reverseChapter(user,id,in.reason());}
}
