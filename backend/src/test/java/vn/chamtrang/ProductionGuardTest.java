package vn.chamtrang;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import vn.chamtrang.common.ProductionGuard;
import static org.assertj.core.api.Assertions.*;
class ProductionGuardTest {
 MockEnvironment valid(){return new MockEnvironment().withProperty("app.security-key","AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=").withProperty("app.finance-mfa-required","true").withProperty("spring.datasource.url","jdbc:postgresql://db/wain").withProperty("spring.datasource.password","not-a-real-secret").withProperty("app.demo","false").withProperty("server.servlet.session.cookie.secure","true").withProperty("app.otp-secret","test-only-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ").withProperty("app.payment-mode","DISABLED").withProperty("app.payout-mode","DISABLED").withProperty("spring.mail.host","smtp.example.test").withProperty("spring.mail.properties.mail.smtp.starttls.required","true");}
 @Test void safeClosedPaymentConfigurationCanStart(){assertThatCode(()->ProductionGuard.validate(valid())).doesNotThrowAnyException();}
 @Test void rejectsDemoH2AndInsecureCookies(){var e=valid().withProperty("app.demo","true").withProperty("spring.datasource.url","jdbc:h2:mem:test").withProperty("server.servlet.session.cookie.secure","false");assertThatThrownBy(()->ProductionGuard.validate(e)).hasMessageContaining("PostgreSQL").hasMessageContaining("APP_DEMO").hasMessageContaining("Secure");}
 @Test void rejectsMockPaymentsAndDefaultSecretsWithoutPrintingValues(){var e=valid().withProperty("app.payment-mode","MOCK").withProperty("app.otp-secret","local-super-secret-do-not-print-this");assertThatThrownBy(()->ProductionGuard.validate(e)).hasMessageContaining("PAYMENT_MODE").hasMessageNotContaining("local-super-secret");}
 @Test void payoutsRequireKeyOwnerAndSeparatedDuties(){assertThatThrownBy(()->ProductionGuard.validate(valid().withProperty("app.payout-mode","MANUAL"))).hasMessageContaining("PAYOUT_ENCRYPTION_KEY").hasMessageContaining("FINANCE_OWNER_EMAIL").hasMessageContaining("separated");}
}
