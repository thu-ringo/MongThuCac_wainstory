package vn.chamtrang;
import java.util.*;
import java.util.concurrent.*;
import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.sql.Timestamp;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.chamtrang.wallet.*;
import vn.chamtrang.identity.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:sepay;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.storage-path=./target/sepay-covers","app.payment-mode=SEPAY","app.sepay.webhook-key=test-only-sepay-webhook-key-32-characters","app.sepay.account=1234567890","app.sepay.bank=MB","app.sepay.name=TEST ONLY"}) @AutoConfigureMockMvc
class SepayIntegrationTest {
 @Autowired PaymentService payments;@Autowired SepayService sepay;@Autowired WalletService wallets;@Autowired IdentityService users;@Autowired JdbcTemplate db;@Autowired MockMvc mvc;
 static final String AUTH="Apikey test-only-sepay-webhook-key-32-characters";
 IdentityService.Profile account(){return users.register(UUID.randomUUID()+"@example.test","Ví kiểm thử","Testing!2026pass");}
 SepayService.Webhook event(Map<String,Object> order,long id,long amount){return new SepayService.Webhook(id,"1234567890","in",BigDecimal.valueOf(amount),order.get("transferContent").toString(),null,"BANK-"+id,LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));}
 @Test void confirmedTransfersAreIdempotentEvenWithConcurrentCallbacks()throws Exception {var user=account();var order=payments.create(user.id(),"xu-10",UUID.randomUUID().toString());var event=event(order,10101,10000);var pool=Executors.newFixedThreadPool(4);try{var futures=new ArrayList<Future<?>>();for(int i=0;i<4;i++)futures.add(pool.submit(()->sepay.receive(AUTH,event)));for(var f:futures)f.get(20,TimeUnit.SECONDS);}finally{pool.shutdownNow();}assertThat(wallets.balance(user.id())).isEqualTo(10);assertThat(wallets.ledger(user.id())).hasSize(1);assertThat(payments.get(user.id(),(UUID)order.get("id")).get("status")).isEqualTo("CREDITED");assertThat(payments.demo()).isFalse();assertThatThrownBy(()->payments.simulate(user.id(),(UUID)order.get("id"))).isInstanceOf(Problem.class);}
 @Test void invalidAuthWrongAmountsAndLatePaymentsNeverCredit(){var user=account();var order=payments.create(user.id(),"xu-10",UUID.randomUUID().toString());assertThatThrownBy(()->sepay.receive("Apikey forged",event(order,20201,10000))).isInstanceOf(Problem.class);sepay.receive(AUTH,event(order,20202,9999));assertThat(wallets.balance(user.id())).isZero();assertThat(payments.get(user.id(),(UUID)order.get("id")).get("status")).isEqualTo("REVIEW_REQUIRED");var late=payments.create(user.id(),"xu-10",UUID.randomUUID().toString());db.update("UPDATE topup_orders SET created_at=?,expires_at=? WHERE id=?",Timestamp.from(Instant.now().minusSeconds(3600)),Timestamp.from(Instant.now().minusSeconds(60)),late.get("id"));sepay.receive(AUTH,event(late,20203,10000));assertThat(wallets.balance(user.id())).isZero();assertThat(payments.get(user.id(),(UUID)late.get("id")).get("status")).isEqualTo("REVIEW_REQUIRED");}
 @Test void webhookIsPublicButAuthenticatedAndOrderStatusIsOwnerOnly()throws Exception {var user=account();var order=payments.create(user.id(),"xu-10",UUID.randomUUID().toString());String body="{\"id\":30301,\"gateway\":\"MBBank\",\"accountNumber\":\"1234567890\",\"transferType\":\"in\",\"transferAmount\":10000,\"content\":\""+order.get("transferContent")+"\",\"referenceCode\":\"BANK30301\",\"transactionDate\":\""+LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"))+"\"}";
  mvc.perform(post("/api/v1/payments/sepay/webhook").contentType("application/json").content(body)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/payments/sepay/webhook").header("Authorization",AUTH).contentType("application/json").content(body)).andExpect(status().isOk()).andExpect(jsonPath("$.success").value(true));
  mvc.perform(get("/api/v1/me/topups/"+order.get("id")).with(user(user.email()).roles("USER"))).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CREDITED"));
  mvc.perform(get("/api/v1/me/topups/"+order.get("id")).with(user("reader@chamtrang.local").roles("USER"))).andExpect(status().isNotFound());
  assertThat(wallets.balance(user.id())).isEqualTo(10);
 }
 @Test void mismatchedReplayCannotCreditDifferentAmounts(){var user=account();String key=UUID.randomUUID().toString();var order=payments.create(user.id(),"xu-10",key);assertThat(payments.create(user.id(),"xu-10",key).get("id")).isEqualTo(order.get("id"));sepay.receive(AUTH,event(order,40401,10000));assertThatThrownBy(()->sepay.receive(AUTH,event(order,40401,20000))).isInstanceOf(Problem.class);assertThat(wallets.balance(user.id())).isEqualTo(10);}
 @Test void outgoingUnknownAndWrongAccountTransfersNeverCredit(){var user=account();var order=payments.create(user.id(),"xu-10",UUID.randomUUID().toString());var event=event(order,50501,10000);sepay.receive(AUTH,new SepayService.Webhook(50501,event.accountNumber(),"out",event.transferAmount(),event.content(),null,"OUT50501",event.transactionDate()));sepay.receive(AUTH,new SepayService.Webhook(50502,event.accountNumber(),"in",event.transferAmount(),"KHONG CO MA DON",null,"UNKNOWN50502",event.transactionDate()));assertThatThrownBy(()->sepay.receive(AUTH,new SepayService.Webhook(50503,"WRONGACCOUNT","in",event.transferAmount(),event.content(),null,"WRONG50503",event.transactionDate()))).isInstanceOf(Problem.class);assertThat(wallets.balance(user.id())).isZero();assertThat(payments.get(user.id(),(UUID)order.get("id")).get("status")).isEqualTo("PENDING");}
 @Test void orderCreationIsRateLimited(){var user=account();for(int i=0;i<20;i++)payments.create(user.id(),"xu-10",UUID.randomUUID().toString());assertThatThrownBy(()->payments.create(user.id(),"xu-10",UUID.randomUUID().toString())).isInstanceOfSatisfying(Problem.class,p->assertThat(p.status).isEqualTo(429));}
}
