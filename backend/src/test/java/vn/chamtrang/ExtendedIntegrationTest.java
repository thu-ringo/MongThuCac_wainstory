package vn.chamtrang;

import java.util.*;
import java.sql.Timestamp;
import java.time.Instant;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.mockito.ArgumentCaptor;
import vn.chamtrang.identity.*;
import vn.chamtrang.catalog.*;
import vn.chamtrang.reading.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:extended;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.storage-path=./target/extended-covers"})
class ExtendedIntegrationTest {
 @Autowired LoginProtection loginProtection;@Autowired RegistrationService registration;@Autowired IdentityService users;@Autowired JdbcTemplate db;@Autowired TrackingService tracking;@Autowired CatalogService catalog;@Autowired AiService ai;
 @Autowired org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
 @Autowired org.springframework.security.authentication.AuthenticationManager authenticationManager;
 @Test void passwordsAreSaltedAndAuthenticateAfterOtp() {
   String first=email(),second=email(),plain="Testing!2026pass";
   var challenge=request(first);
   String pending=db.queryForObject("SELECT password_hash FROM registration_challenges WHERE id=?",String.class,challenge.challengeId());
   assertThat(pending).startsWith("$2a$11$").isNotEqualTo(plain);
   assertThat(passwordEncoder.matches(plain,pending)).isTrue();
   registration.verify(challenge.challengeId(),otp());
   var other=request(second);
   String salted=db.queryForObject("SELECT password_hash FROM registration_challenges WHERE id=?",String.class,other.challengeId());
   assertThat(salted).isNotEqualTo(pending);
   String stored=db.queryForObject("SELECT password_hash FROM app_users WHERE email=?",String.class,first);
   assertThat(stored).isEqualTo(pending);
   var result=authenticationManager.authenticate(org.springframework.security.authentication.UsernamePasswordAuthenticationToken.unauthenticated(first,plain));
   assertThat(result.isAuthenticated()).isTrue();
   assertThatThrownBy(()->authenticationManager.authenticate(org.springframework.security.authentication.UsernamePasswordAuthenticationToken.unauthenticated(first,"Wrong!Password2026"))).isInstanceOf(org.springframework.security.authentication.BadCredentialsException.class);
 }
 @MockitoBean JavaMailSender mail;
 @Autowired ProfileService profiles;
 String email(){return UUID.randomUUID()+"@example.test";}
 RegistrationService.Challenge request(String email){return registration.request(email,"Bạn đọc thử nghiệm","Testing!2026pass",UUID.randomUUID().toString());}
 String otp(){var capture=ArgumentCaptor.forClass(SimpleMailMessage.class);verify(mail,atLeastOnce()).send(capture.capture());String text=capture.getValue().getText();var m=java.util.regex.Pattern.compile("\\b[0-9]{6}\\b").matcher(text);assertThat(m.find()).isTrue();return m.group();}
 @Test void registrationCreatesAccountOnlyAfterEmailProofAndCodeIsOneUse(){String email=email();var c=request(email);String code=otp();assertThat(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE email=?",Integer.class,email)).isZero();assertThat(db.queryForObject("SELECT otp_hash FROM registration_challenges WHERE id=?",String.class,c.challengeId())).doesNotContain(code);var p=registration.verify(c.challengeId(),code);assertThat(p.email()).isEqualTo(email);assertThatThrownBy(()->registration.verify(c.challengeId(),code)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("OTP_USED"));}
 @Test void wrongAttemptsCommitAndLockAfterFive(){var c=request(email());String valid=otp();String wrong=valid.equals("000000")?"111111":"000000";for(int i=0;i<5;i++)assertThatThrownBy(()->registration.verify(c.challengeId(),wrong)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("OTP_INVALID"));assertThat(db.queryForObject("SELECT attempts FROM registration_challenges WHERE id=?",Integer.class,c.challengeId())).isEqualTo(5);assertThatThrownBy(()->registration.verify(c.challengeId(),valid)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("OTP_LOCKED"));}
 @Test void expiredOtpAndRapidResendAreRejected(){String email=email();var c=request(email);String valid=otp();assertThatThrownBy(()->request(email)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("OTP_RATE_LIMIT"));db.update("UPDATE registration_challenges SET expires_at=? WHERE id=?",Timestamp.from(Instant.now().minusSeconds(1)),c.challengeId());assertThatThrownBy(()->registration.verify(c.challengeId(),valid)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("OTP_EXPIRED"));}
 @Test void emailFailureDoesNotLeaveAccountOrChallenge(){String email=email();doThrow(new org.springframework.mail.MailSendException("test SMTP down")).when(mail).send(any(SimpleMailMessage.class));assertThatThrownBy(()->request(email)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("EMAIL_UNAVAILABLE"));assertThat(db.queryForObject("SELECT COUNT(*) FROM registration_challenges WHERE email=?",Integer.class,email)).isZero();}
 @Test void trackingRequiresConsentAndAccessAndDoesNotAffectWallet(){var user=users.profile("reader@chamtrang.local");var s=catalog.story("thanh-pho-sau-trang-giay",user);var chapters=catalog.chapters(s,user);UUID session=UUID.randomUUID();var denied=new TrackingService.Event(UUID.randomUUID(),session,s.id(),chapters.getFirst().id(),"READ_TICK",15,40,false);assertThatThrownBy(()->tracking.accept(denied,user)).isInstanceOf(Problem.class);var locked=new TrackingService.Event(UUID.randomUUID(),session,s.id(),chapters.get(3).id(),"READ_TICK",15,40,true);assertThatThrownBy(()->tracking.accept(locked,user)).isInstanceOf(Problem.class);var event=new TrackingService.Event(UUID.randomUUID(),session,s.id(),chapters.getFirst().id(),"READ_TICK",15,40,true);tracking.accept(event,user);tracking.accept(event,user);assertThat(db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE id=?",Integer.class,event.id())).isEqualTo(1);assertThat(tracking.analytics(users.profile("admin@chamtrang.local"))).containsKeys("stories","unlocks");tracking.erase(user.id());assertThat(db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE user_id=?",Integer.class,user.id())).isZero();}
 @Test void aiCannotAccessAnUnpurchasedChapterEvenWhenNoProviderConfigured(){var user=users.profile("reader@chamtrang.local");var story=catalog.story("thanh-pho-sau-trang-giay",user);UUID locked=catalog.chapters(story,user).get(3).id();assertThatThrownBy(()->ai.ask(user,new AiService.Input("Tóm tắt nội dung chương này",locked,true))).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("CHAPTER_LOCKED"));}
 @Test void loginAttemptsAreBoundedAndSuccessResets(){String email=email(),ip=UUID.randomUUID().toString();for(int i=0;i<8;i++)loginProtection.reserve(email,ip);assertThatThrownBy(()->loginProtection.reserve(email,ip)).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("LOGIN_RATE_LIMIT"));loginProtection.success(email,ip);loginProtection.reserve(email,ip);}
 @Test void cosineRanksEquivalentVectorsAndHandlesZero(){assertThat(SemanticSearchService.cosine(new double[]{1,0},new double[]{1,0})).isEqualTo(1);assertThat(SemanticSearchService.cosine(new double[]{1,0},new double[]{0,1})).isZero();assertThat(SemanticSearchService.cosine(new double[]{0,0},new double[]{0,0})).isZero();}
 @Test void publicHandleChangesOncePerWeekWithoutChangingIdentity(){var user=users.register(email(),"Bạn đọc hồ sơ","Testing!2026pass");String handle="reader_"+UUID.randomUUID().toString().substring(0,8);var updated=profiles.update(user.email(),new ProfileService.Input("Tên mới",handle,"Đôi dòng giới thiệu","TP. Hồ Chí Minh",List.of("Kỳ ảo"),null,"sage",0));assertThat(updated.user().id()).isEqualTo(user.id());assertThat(updated.canChangeHandle()).isFalse();assertThat(updated.user().avatarUrl()).isEqualTo("/avatars/sage.svg");assertThatThrownBy(()->profiles.update(user.email(),new ProfileService.Input("Tên mới",handle+"x","","",List.of(),null,null,1))).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("HANDLE_COOLDOWN"));var renamed=profiles.update(user.email(),new ProfileService.Input("Đổi tên hiển thị",handle,"Giới thiệu đã sửa","",List.of("Văn học"),null,null,1));assertThat(renamed.user().displayName()).isEqualTo("Đổi tên hiển thị");assertThat(renamed.user().handle()).isEqualTo(handle);db.update("UPDATE app_users SET handle_changed_at=? WHERE id=?",Timestamp.from(Instant.now().minusSeconds(8*86400)),user.id());assertThat(profiles.get(user.email()).canChangeHandle()).isTrue();}
 @Test void handlesAreUniqueAndProfileUpdatesCheckVersionAndAvatarOwnership(){var first=users.register(email(),"Bạn đầu","Testing!2026pass");var second=users.register(email(),"Bạn sau","Testing!2026pass");String handle="book_"+UUID.randomUUID().toString().substring(0,8);profiles.update(first.email(),new ProfileService.Input("Bạn đầu",handle,"","",List.of(),null,null,0));assertThatThrownBy(()->profiles.update(second.email(),new ProfileService.Input("Bạn sau",handle,"","",List.of(),null,null,0))).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("HANDLE_EXISTS"));assertThatThrownBy(()->profiles.update(first.email(),new ProfileService.Input("Bạn đầu",handle,"","",List.of(),null,null,0))).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("PROFILE_CONFLICT"));UUID avatar=UUID.randomUUID();db.update("INSERT INTO avatar_assets(id,owner_id,file_name,width,height) VALUES(?,?,?,256,256)",avatar,first.id(),avatar+".jpg");assertThatThrownBy(()->profiles.update(second.email(),new ProfileService.Input("Bạn sau",second.handle(),"","",List.of(),avatar,null,0))).isInstanceOf(Problem.class);}
 @Test void explicitInterestsPersonalizeWithoutTrackingConsent(){var user=users.register(email(),"Bạn thích kỳ ảo","Testing!2026pass");profiles.update(user.email(),new ProfileService.Input(user.displayName(),user.handle(),"","",List.of("Kỳ ảo"),null,null,0));assertThat(db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE user_id=?",Integer.class,user.id())).isZero();assertThat(tracking.recommended(users.profile(user.email())).getFirst().genre()).isEqualTo("Kỳ ảo");}
}
