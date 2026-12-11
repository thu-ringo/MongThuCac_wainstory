package vn.chamtrang;
import java.util.*;
import java.time.*;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.SimpleMailMessage;
import com.fasterxml.jackson.databind.ObjectMapper;
import vn.chamtrang.identity.*;
import vn.chamtrang.wallet.TransactionAuthorization;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:account-security;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=false","app.mail-outbox-enabled=false","app.finance-mfa-required=true"})
@AutoConfigureMockMvc class AccountSecurityIntegrationTest {
 @Autowired JdbcTemplate db;@Autowired MockMvc mvc;@Autowired IdentityService users;@Autowired PasswordRecovery recovery;@Autowired SecurityTokens tokens;@Autowired AccountSessions sessions;@Autowired TotpService mfa;@Autowired TransactionAuthorization transactions;@Autowired MailOutbox outbox;@Autowired ObjectMapper json;
 @MockitoBean JavaMailSender mail;
 final String password="SecurityTest!2026";
 IdentityService.Profile person(){return users.register(UUID.randomUUID()+"@example.test","Người kiểm thử",password);}
 Map<String,Object> request(String email){return (Map<String,Object>)recovery.request(email);}
 String otp(UUID challenge,String email){var row=db.queryForList("SELECT id,body_ciphertext FROM mail_outbox WHERE recipient=? ORDER BY created_at DESC",email).getFirst();String body=tokens.decrypt("mail:"+row.get("id"),row.get("body_ciphertext").toString());var match=Pattern.compile("[0-9]{6}").matcher(body);assertThat(match.find()).isTrue();return match.group();}
 MockHttpSession login(String email,String code)throws Exception{var body=new LinkedHashMap<String,Object>();body.put("email",email);body.put("password",password);if(code!=null)body.put("code",code);return (MockHttpSession)mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json").content(json.writeValueAsString(body))).andExpect(status().isOk()).andReturn().getRequest().getSession(false);}
 List<String> enable(IdentityService.Profile p){var setup=(Map<String,Object>)mfa.setup(p.id(),p.email());String secret=setup.get("secret").toString();var codes=mfa.confirm(p.id(),TotpService.generate(secret,Instant.now().getEpochSecond()/30-1));assertThat(db.queryForObject("SELECT secret_ciphertext FROM mfa_credentials WHERE user_id=?",String.class,p.id())).doesNotContain(secret);return codes;}
 @Test void resetIsSingleUseAndRevokesAllRealLoginSessions()throws Exception{
  var p=person();var first=login(p.email(),null);var second=login(p.email(),null);var r=request(p.email());UUID id=(UUID)r.get("challengeId");String code=otp(id,p.email());
  assertThatThrownBy(()->recovery.reset(id,"000000".equals(code)?"111111":"000000","NewPassword!2026")).isInstanceOf(Problem.class);
  assertThat(db.queryForObject("SELECT attempts FROM password_resets WHERE id=?",Integer.class,id)).isEqualTo(1);
  recovery.reset(id,code,"NewPassword!2026");assertThatThrownBy(()->recovery.reset(id,code,"OtherPassword!2026")).isInstanceOf(Problem.class);
  mvc.perform(get("/api/v1/auth/me").session(first)).andExpect(status().isUnauthorized());mvc.perform(get("/api/v1/auth/me").session(second)).andExpect(status().isUnauthorized());
  mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json").content(json.writeValueAsString(Map.of("email",p.email(),"password","NewPassword!2026")))).andExpect(status().isOk());
 }
 @Test void unknownEmailGetsSamePublicShapeWithoutAnEmail(){var p=person();var existing=request(p.email());var absent=request(UUID.randomUUID()+"@example.test");assertThat(absent.keySet()).isEqualTo(existing.keySet());assertThat(absent.get("message")).isEqualTo(existing.get("message"));UUID id=(UUID)absent.get("challengeId");assertThat(db.queryForObject("SELECT user_id FROM password_resets WHERE id=?",UUID.class,id)).isNull();assertThatThrownBy(()->recovery.reset(id,"123456","ValidPassword!2026")).isInstanceOf(Problem.class);}
 @Test void fiveWrongAttemptsLockEvenWhenTheCorrectCodeIsLaterProvided(){var p=person();UUID id=(UUID)request(p.email()).get("challengeId");String code=otp(id,p.email()),wrong=code.equals("000000")?"111111":"000000";for(int i=0;i<5;i++)assertThatThrownBy(()->recovery.reset(id,wrong,"NextPassword!2026")).isInstanceOf(Problem.class);assertThatThrownBy(()->recovery.reset(id,code,"NextPassword!2026")).isInstanceOf(Problem.class);}
 @Test void canRevokeAnotherSessionAndCannotRevokeSomeoneElses()throws Exception{var a=person();var b=person();var one=login(a.email(),null);var two=login(a.email(),null);UUID id=(UUID)two.getAttribute(AccountSessions.ID);assertThatThrownBy(()->sessions.revoke(b.id(),id)).isInstanceOf(Problem.class);sessions.revoke(a.id(),id);mvc.perform(get("/api/v1/auth/me").session(two)).andExpect(status().isUnauthorized());mvc.perform(get("/api/v1/auth/me").session(one)).andExpect(status().isOk());}
 @Test void loginRequiresMfaAndRecoveryCodesCannotBeReplayed()throws Exception{var p=person();var codes=enable(p);mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType("application/json").content(json.writeValueAsString(Map.of("email",p.email(),"password",password)))).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("MFA_REQUIRED"));login(p.email(),codes.getFirst());assertThatThrownBy(()->mfa.verify(p.id(),codes.getFirst())).isInstanceOf(Problem.class);assertThat(db.queryForObject("SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id=? AND used_at IS NULL",Integer.class,p.id())).isEqualTo(9);}
 @Test void transactionProofIsBoundToAmountSessionAndSingleUse(){var p=person();var codes=enable(p);UUID bank=UUID.randomUUID();db.update("INSERT INTO author_bank_accounts(id,author_id,environment,bank_code,holder_name,account_ciphertext,account_masked,status) VALUES(?,?,'LIVE','VCB','TEST AUTHOR','ciphertext','***1234','VERIFIED')",bank,p.id());var req=new MockHttpServletRequest();req.setSession(new MockHttpSession());var data=TransactionAuthorization.data("bankAccountId",bank,"amountVnd",50000,"idempotencyKey",UUID.randomUUID());var issued=(Map<String,Object>)transactions.issue(p.id(),p.email(),"WITHDRAW_REQUEST",data,codes.getFirst(),req);String proof=issued.get("token").toString();req.addHeader("X-Transaction-Authorization",proof);
  var changed=new TreeMap<>(data);changed.put("amountVnd","60000");assertThatThrownBy(()->transactions.consume(p.id(),"WITHDRAW_REQUEST",changed,req)).isInstanceOf(Problem.class);
  var other=new MockHttpServletRequest();other.setSession(new MockHttpSession());other.addHeader("X-Transaction-Authorization",proof);assertThatThrownBy(()->transactions.consume(p.id(),"WITHDRAW_REQUEST",data,other)).isInstanceOf(Problem.class);
  transactions.consume(p.id(),"WITHDRAW_REQUEST",data,req);assertThatThrownBy(()->transactions.consume(p.id(),"WITHDRAW_REQUEST",data,req)).isInstanceOf(Problem.class);
 }
 @Test void outboxEncryptsOtpAndRetriesWithoutHoldingDatabaseTransaction(){var p=person();UUID id=(UUID)request(p.email()).get("challengeId");String otp=otp(id,p.email());var row=db.queryForList("SELECT id,body_ciphertext FROM mail_outbox WHERE recipient=?",p.email()).getFirst();assertThat(row.get("body_ciphertext").toString()).doesNotContain(otp);doThrow(new org.springframework.mail.MailSendException("simulated smtp outage")).when(mail).send(any(SimpleMailMessage.class));outbox.drain();assertThat(db.queryForObject("SELECT status FROM mail_outbox WHERE id=?",String.class,row.get("id"))).isEqualTo("PENDING");doNothing().when(mail).send(any(SimpleMailMessage.class));db.update("UPDATE mail_outbox SET next_attempt_at=CURRENT_TIMESTAMP WHERE id=?",row.get("id"));outbox.drain();assertThat(db.queryForObject("SELECT status FROM mail_outbox WHERE id=?",String.class,row.get("id"))).isEqualTo("SENT");assertThat(db.queryForObject("SELECT body_ciphertext FROM mail_outbox WHERE id=?",String.class,row.get("id"))).isEmpty();}
 @Test void totpMatchesRfc6238Sha1Vector(){assertThat(TotpService.generate("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",1)).isEqualTo("287082");}
}
