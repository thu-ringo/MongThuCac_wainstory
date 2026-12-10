package vn.chamtrang;
import java.util.*;
import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.chamtrang.identity.IdentityService;
import vn.chamtrang.wallet.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:live-earnings;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=false","app.payment-mode=SEPAY","app.payout-mode=MANUAL","app.payout-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=","app.sepay.webhook-key=test-only-sepay-webhook-key-32-characters","app.sepay.account=1234567890","app.sepay.bank=MB","app.sepay.name=TEST ONLY"})
class LiveEarningsIntegrationTest {
 @Autowired JdbcTemplate db;@Autowired IdentityService users;@Autowired WalletService wallets;@Autowired PaymentService payments;@Autowired SepayService sepay;@Autowired WithdrawalService payouts;
 IdentityService.Profile person(){return users.register(UUID.randomUUID()+"@example.test","Kiểm thử nguồn xu","Testing!2026pass");}
 UUID chapter(UUID author){UUID story=UUID.randomUUID(),chapter=UUID.randomUUID();db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status) VALUES(?,?,?,?,?,?,?,?,?)",story,"s-"+story,author,"Test nguồn xu","Tác giả","Nội dung mẫu để kiểm thử nguồn tiền","Văn học","/covers/test.svg","PUBLISHED");db.update("INSERT INTO chapters(id,story_id,sequence,title,status,policy,coin_price,draft_html) VALUES(?,?,4,'Chương thu phí','PUBLISHED','COIN',2,'<p>Test</p>')",chapter,story);return chapter;}
 @Test void onlyAuthenticatedBankCreditCanFundLiveEarnings(){var author=person();var buyer=person();UUID chapter=chapter(author.id());db.update("UPDATE wallets SET balance=100 WHERE user_id=?",buyer.id());assertThatThrownBy(()->wallets.unlock(buyer.id(),chapter,2)).isInstanceOfSatisfying(Problem.class,p->assertThat(p.code).isEqualTo("UNVERIFIED_COINS"));var order=payments.create(buyer.id(),"xu-10",UUID.randomUUID().toString());var event=new SepayService.Webhook(90001,"1234567890","in",BigDecimal.valueOf(10000),order.get("transferContent").toString(),null,"SOURCE-90001",LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));sepay.receive("Apikey test-only-sepay-webhook-key-32-characters",event);wallets.unlock(buyer.id(),chapter,2);wallets.unlock(buyer.id(),chapter,2);assertThat(payouts.summary(author.id()).get("environment")).isEqualTo("LIVE");assertThat(payouts.summary(author.id()).get("availableVnd")).isEqualTo(1400L);assertThat(db.queryForObject("SELECT cash_balance_coins FROM wallets WHERE user_id=?",Long.class,buyer.id())).isEqualTo(8);assertThat(db.queryForObject("SELECT COUNT(*) FROM author_earnings WHERE author_id=?",Integer.class,author.id())).isEqualTo(1);assertThatThrownBy(()->payments.simulate(buyer.id(),(UUID)order.get("id"))).isInstanceOf(Problem.class);}
}
