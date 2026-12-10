package vn.chamtrang;
import java.util.*;
import java.util.concurrent.*;
import java.io.ByteArrayOutputStream;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import vn.chamtrang.wallet.*;
import vn.chamtrang.identity.IdentityService;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:withdrawals;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=20000","app.demo=true","app.payout-mode=DEMO","app.payout-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="})
@AutoConfigureMockMvc class WithdrawalIntegrationTest {
 @Autowired JdbcTemplate db;@Autowired IdentityService users;@Autowired WalletService wallets;@Autowired PaymentService payments;@Autowired WithdrawalService service;@Autowired FinanceAuth reauth;@Autowired MockMvc mvc;@Autowired PlatformTransactionManager manager;
 final String password="Testing!2026pass";
 IdentityService.Profile person(){return users.register(UUID.randomUUID()+"@example.test","Người kiểm thử",password);}
 UUID admin(){var a=person();db.update("UPDATE app_users SET role='ADMIN' WHERE id=?",a.id());return a.id();}
 UUID story(UUID author){UUID id=UUID.randomUUID();db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status) VALUES(?,?,?,?,?,?,?,?,?)",id,"test-"+id,author,"Truyện kiểm thử","Tác giả","Nội dung riêng cho kiểm thử tài chính","Văn học","/covers/test.svg","PUBLISHED");return id;}
 UUID chapter(UUID story,int sequence){UUID id=UUID.randomUUID();db.update("INSERT INTO chapters(id,story_id,sequence,title,status,policy,coin_price,draft_html) VALUES(?,?,?,?,'PUBLISHED','COIN',2,'<p>Test</p>')",id,story,sequence,"Chương "+sequence);return id;}
 void fund(UUID buyer){var o=payments.create(buyer,"xu-100",UUID.randomUUID().toString());payments.simulate(buyer,(UUID)o.get("id"));}
 void earn(UUID author,int count){UUID s=story(author);var b=person();fund(b.id());for(int i=0;i<count;i++)wallets.unlock(b.id(),chapter(s,i+4),2);}
 UUID bank(UUID author,UUID admin){UUID id=service.account(author,"VCB","NGUOI KIEM THU","0123456789");service.verifyBank(admin,id);return id;}
 void parallel(int count,Callable<?> work)throws Exception{var pool=Executors.newFixedThreadPool(count);try{var tasks=new ArrayList<Callable<Object>>();for(int i=0;i<count;i++)tasks.add(()->work.call());for(var f:pool.invokeAll(tasks))f.get(30,TimeUnit.SECONDS);}finally{pool.shutdownNow();}}
 @Test void tenNewPurchasesOfTwoCoinsProduceFourteenAuthorCoinsAndSixPlatformCoins()throws Exception{
  var author=person();UUID s=story(author.id()),c=chapter(s,4);for(int i=0;i<10;i++){var b=person();fund(b.id());wallets.unlock(b.id(),c,2);wallets.unlock(b.id(),c,2);}
  assertThat(service.summary(author.id()).get("availableVnd")).isEqualTo(14000L);
  assertThat(db.queryForObject("SELECT SUM(gross_vnd) FROM author_earnings WHERE author_id=?",Long.class,author.id())).isEqualTo(20000);
  assertThat(db.queryForObject("SELECT SUM(platform_vnd) FROM author_earnings WHERE author_id=?",Long.class,author.id())).isEqualTo(6000);
  assertThat(db.queryForObject("SELECT COUNT(*) FROM author_earnings WHERE author_id=?",Integer.class,author.id())).isEqualTo(10);
 }
 @Test void concurrentUnlocksAccrueOnlyOnceAndNoCashFromDemo()throws Exception{
  var a=person();var b=person();fund(b.id());UUID c=chapter(story(a.id()),4);parallel(8,()->wallets.unlock(b.id(),c,2));
  assertThat(service.summary(a.id()).get("availableVnd")).isEqualTo(1400L);
  assertThat(db.queryForObject("SELECT COUNT(*) FROM author_earnings WHERE author_id=? AND environment='LIVE'",Integer.class,a.id())).isZero();
  assertThat(db.queryForObject("SELECT cash_balance_coins FROM wallets WHERE user_id=?",Long.class,b.id())).isZero();
 }
 @Test void minimumFiftyCoinsNoReaderCoinCashoutAndEncryptedBank(){var a=person();UUID admin=admin(),bank=bank(a.id(),admin);fund(a.id());assertThatThrownBy(()->service.request(a.id(),bank,49000,UUID.randomUUID().toString())).isInstanceOf(Problem.class);assertThatThrownBy(()->service.request(a.id(),bank,50000,UUID.randomUUID().toString())).isInstanceOfSatisfying(Problem.class,p->assertThat(p.code).isEqualTo("INSUFFICIENT_EARNINGS"));assertThat(db.queryForObject("SELECT account_ciphertext FROM author_bank_accounts WHERE id=?",String.class,bank)).doesNotContain("0123456789");assertThat(service.reveal(admin,bank)).isEqualTo("0123456789");}
 @Test void simultaneousRequestsReserveOnceCancelReleasesOnce()throws Exception{var a=person();UUID admin=admin(),bank=bank(a.id(),admin);earn(a.id(),36);String key=UUID.randomUUID().toString();parallel(6,()->service.request(a.id(),bank,50000,key));assertThat(service.history(a.id())).hasSize(1);var r=service.history(a.id()).getFirst();UUID id=(UUID)r.get("id");assertThat(service.summary(a.id()).get("availableVnd")).isEqualTo(400L);assertThat(service.summary(a.id()).get("reservedVnd")).isEqualTo(50000L);assertThatThrownBy(()->service.request(a.id(),bank,50000,UUID.randomUUID().toString())).isInstanceOf(Problem.class);service.action(a.id(),id,0,"CANCEL","",false);assertThat(service.summary(a.id()).get("availableVnd")).isEqualTo(50400L);assertThatThrownBy(()->service.action(a.id(),id,0,"CANCEL","",false)).isInstanceOf(Problem.class);assertThat(service.summary(a.id()).get("reservedVnd")).isEqualTo(0L);}
 @Test void paidRequiresCorrectEvidenceStateAndCannotDoublePay()throws Exception{var a=person();UUID admin=admin(),bank=bank(a.id(),admin);earn(a.id(),36);UUID id=(UUID)service.request(a.id(),bank,50000,UUID.randomUUID().toString()).get("id");assertThatThrownBy(()->service.paid(admin,id,0,"BANK001",50000,UUID.randomUUID())).isInstanceOf(Problem.class);service.action(admin,id,0,"APPROVE","",true);service.action(admin,id,1,"BEGIN","",true);service.action(admin,id,2,"UNKNOWN","Cần tra soát",true);assertThatThrownBy(()->service.action(a.id(),id,3,"CANCEL","",false)).isInstanceOf(Problem.class);UUID evidence=evidence(admin);assertThatThrownBy(()->service.paid(admin,id,3,"BANK001",49000,evidence)).isInstanceOf(Problem.class);service.paid(admin,id,3,"BANK001",50000,evidence);assertThat(service.summary(a.id()).get("paidVnd")).isEqualTo(50000L);assertThat(service.summary(a.id()).get("reservedVnd")).isEqualTo(0L);assertThatThrownBy(()->service.paid(admin,id,3,"BANK001",50000,evidence)).isInstanceOf(Problem.class);assertThat(db.queryForObject("SELECT COALESCE(SUM(e.signed_amount_vnd),0) FROM earning_ledger_entries e JOIN earning_ledger_transactions t ON t.id=e.transaction_id WHERE t.author_id=?",Long.class,a.id())).isZero();}
 UUID evidence(UUID admin)throws Exception{var output=new ByteArrayOutputStream();ImageIO.write(new BufferedImage(32,32,BufferedImage.TYPE_INT_RGB),"png",output);return service.evidence(admin,new MockMultipartFile("file","proof.png","image/png",output.toByteArray()));}
 @Test void failedEarningsInsertRollsBackReaderCharge(){var a=person();var b=person();fund(b.id());UUID c=chapter(story(a.id()),4);new TransactionTemplate(manager).execute(s->{db.update("UPDATE app_users SET role='ADMIN' WHERE id=?",a.id());return null;});long before=wallets.balance(b.id());assertThatThrownBy(()->new TransactionTemplate(manager).execute(status->{wallets.unlock(b.id(),c,2);throw new IllegalStateException("forced downstream failure");})).isInstanceOf(IllegalStateException.class);assertThat(wallets.balance(b.id())).isEqualTo(before);assertThat(db.queryForObject("SELECT COUNT(*) FROM author_earnings WHERE chapter_id=?",Integer.class,c)).isZero();}
 @Test void apiPermissionsCsrfReauthenticationAndTenantIsolation()throws Exception{var a=person();var b=person();UUID admin=admin();bank(a.id(),admin);mvc.perform(get("/api/v1/author/earnings/summary")).andExpect(status().isUnauthorized());mvc.perform(get("/api/v1/admin/finance").with(user(a.email()).roles("USER"))).andExpect(status().isForbidden());mvc.perform(get("/api/v1/author/bank-accounts").with(user(b.email()).roles("USER"))).andExpect(jsonPath("$.data.length()").value(0));mvc.perform(post("/api/v1/author/bank-accounts").with(user(a.email()).roles("USER")).contentType("application/json").content("{}")).andExpect(status().isForbidden());mvc.perform(post("/api/v1/author/bank-accounts").with(user(a.email()).roles("USER")).with(csrf()).contentType("application/json").content("{\"bankCode\":\"VCB\",\"holderName\":\"TEST USER\",\"accountNumber\":\"123456789\",\"password\":\"wrong\"}")).andExpect(status().isForbidden());for(int i=0;i<7;i++)assertThatThrownBy(()->reauth.verify(a.id(),"wrong")).isInstanceOf(Problem.class);assertThatThrownBy(()->reauth.verify(a.id(),password)).isInstanceOfSatisfying(Problem.class,p->assertThat(p.status).isEqualTo(429));}
 @Test void failedBankTransferRequiresEvidenceAndReleasesOnlyOnce()throws Exception {
  var a=person();UUID admin=admin(),bank=bank(a.id(),admin);earn(a.id(),36);
  UUID id=(UUID)service.request(a.id(),bank,50000,UUID.randomUUID().toString()).get("id");
  service.action(admin,id,0,"APPROVE","",true);service.action(admin,id,1,"BEGIN","",true);service.action(admin,id,2,"UNKNOWN","Cần kiểm tra với ngân hàng",true);
  assertThatThrownBy(()->service.resolveFailed(admin,id,3,"TRACE-FAILED",UUID.randomUUID(),"Ngân hàng xác nhận không chi tiền")).isInstanceOf(Problem.class);
  assertThat(service.summary(a.id()).get("reservedVnd")).isEqualTo(50000L);
  service.resolveFailed(admin,id,3,"trace-failed",evidence(admin),"Ngân hàng xác nhận giao dịch thất bại, chưa có tiền chi");
  assertThat(service.summary(a.id()).get("availableVnd")).isEqualTo(50400L);
  assertThat(service.summary(a.id()).get("reservedVnd")).isEqualTo(0L);
  assertThat(service.summary(a.id()).get("paidVnd")).isEqualTo(0L);
  assertThatThrownBy(()->service.resolveFailed(admin,id,3,"TRACE-FAILED",UUID.randomUUID(),"Ngân hàng xác nhận chưa có tiền chi")).isInstanceOf(Problem.class);
 }
 @Test void decimalAmountsAndPrivateEvidenceAreProtectedOverHttp()throws Exception {
  var a=person();UUID admin=admin(),bank=bank(a.id(),admin),proof=evidence(admin);
  mvc.perform(get("/api/v1/admin/finance/evidence/"+proof).with(user(a.email()).roles("USER"))).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/author/withdrawals").with(user(a.email()).roles("USER")).with(csrf()).header("Idempotency-Key",UUID.randomUUID().toString()).contentType("application/json").content("{\"bankAccountId\":\""+bank+"\",\"amountVnd\":50000.5,\"password\":\""+password+"\"}")).andExpect(status().isBadRequest());
 }

}
