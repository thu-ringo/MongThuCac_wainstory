package vn.chamtrang.wallet;
import java.security.Principal;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import vn.chamtrang.identity.IdentityService;
@RestController @RequestMapping("/api/v1")
public class WalletController {
 private final WalletService wallets;private final PaymentService payments;private final IdentityService users;
 public WalletController(WalletService wallets,PaymentService payments,IdentityService users){this.wallets=wallets;this.payments=payments;this.users=users;}
 private UUID uid(Principal p){return users.profile(p.getName()).id();}
 @GetMapping("/config") Object config(){return Map.of("demo",payments.demo(),"paymentMode",payments.mode());}
 @GetMapping("/packages") Object packages(){return Map.of("data",PaymentService.PACKAGES);}
 @GetMapping("/me/wallet") Object wallet(Principal p){return Map.of("balance",wallets.balance(uid(p)),"transactions",wallets.ledger(uid(p)));}
 public record Topup(String packageId){} public record Unlock(int expectedPrice){} public record Callback(UUID orderId,long amountVnd,String signature){}
 @PostMapping("/me/topups") Object create(Principal p,@RequestHeader("Idempotency-Key")String key,@RequestBody Topup b){return payments.create(uid(p),b.packageId(),key);}
 @GetMapping("/me/topups/{id}") Object status(Principal p,@PathVariable UUID id){return payments.get(uid(p),id);}
 @PostMapping("/me/topups/{id}/simulate") Object simulate(Principal p,@PathVariable UUID id){return payments.simulate(uid(p),id);}
 @PostMapping("/payments/mock/callback") Object callback(@RequestBody Callback b){return payments.confirm(b.orderId(),b.amountVnd(),b.signature());}
 @PostMapping("/chapters/{id}/unlock") Object unlock(Principal p,@PathVariable UUID id,@RequestBody Unlock b){return wallets.unlock(uid(p),id,b.expectedPrice());}
}
