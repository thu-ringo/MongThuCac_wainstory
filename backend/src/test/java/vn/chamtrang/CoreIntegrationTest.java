package vn.chamtrang;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import vn.chamtrang.catalog.*;
import vn.chamtrang.identity.*;
import vn.chamtrang.wallet.*;
import vn.chamtrang.publishing.*;
import vn.chamtrang.reading.*;
import vn.chamtrang.common.*;
import java.util.*;
import java.util.concurrent.*;
import java.io.ByteArrayOutputStream;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:chamtrangtest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=15000","app.storage-path=./target/test-covers","app.demo=true"})
@AutoConfigureMockMvc
class CoreIntegrationTest {
 @Test @org.springframework.transaction.annotation.Transactional void commentTotalIncludesCommentsBeyondVisiblePage() throws Exception {
  UUID story=db.queryForObject("SELECT id FROM stories WHERE slug='thanh-pho-sau-trang-giay'",UUID.class);
  UUID user=db.queryForObject("SELECT id FROM app_users WHERE email='reader@chamtrang.local'",UUID.class);
  db.update("DELETE FROM comments WHERE story_id=?",story);
  for(int i=0;i<53;i++)db.update("INSERT INTO comments(id,user_id,story_id,body) VALUES(?,?,?,?)",UUID.randomUUID(),user,story,"Bình luận thử "+i);
  mvc.perform(get("/api/v1/stories/"+story+"/comments")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(53)).andExpect(jsonPath("$.data.length()").value(50));
 }
 @Autowired CatalogService catalog;@Autowired IdentityService users;@Autowired WalletService wallets;@Autowired PaymentService payments;@Autowired PublishingService publishing;@Autowired ReadingService reading;@Autowired JdbcTemplate db;@Autowired MockMvc mvc;@Autowired PlatformTransactionManager manager;
 IdentityService.Profile newUser(){return users.register(UUID.randomUUID()+"@example.test","Người thử nghiệm","Testing!2026pass");}
 UUID chapter(int seq){return db.queryForObject("SELECT c.id FROM chapters c JOIN stories s ON s.id=c.story_id WHERE s.slug='thanh-pho-sau-trang-giay' AND c.sequence=?",UUID.class,seq);}
 void fund(IdentityService.Profile u){var o=payments.create(u.id(),"xu-10",UUID.randomUUID().toString());payments.simulate(u.id(),(UUID)o.get("id"));}
 @Test void accessIsEnforcedBeforeReturningContent(){assertThat(catalog.content(chapter(1),null).blocks()).isNotEmpty();var u=newUser();assertThatThrownBy(()->catalog.content(chapter(4),null)).isInstanceOfSatisfying(Problem.class,p->assertThat(p.code).isEqualTo("LOGIN_REQUIRED"));assertThatThrownBy(()->catalog.content(chapter(4),u)).isInstanceOfSatisfying(Problem.class,p->assertThat(p.code).isEqualTo("CHAPTER_LOCKED"));}
 @Test void repeatedPaymentCallbacksCreditOnlyOnce()throws Exception{var u=newUser();var o=payments.create(u.id(),"xu-10",UUID.randomUUID().toString());UUID id=(UUID)o.get("id");parallel(8,()->payments.simulate(u.id(),id));assertThat(wallets.balance(u.id())).isEqualTo(10);assertThat(db.queryForObject("SELECT COUNT(*) FROM ledger_transactions WHERE user_id=?",Integer.class,u.id())).isEqualTo(1);assertThat(db.queryForObject("SELECT SUM(e.signed_amount) FROM ledger_entries e JOIN ledger_transactions t ON t.id=e.transaction_id WHERE t.user_id=?",Long.class,u.id())).isZero();}
 @Test void doubleClickAndTwoDevicesNeverDoubleCharge()throws Exception{var u=newUser();fund(u);parallel(12,()->wallets.unlock(u.id(),chapter(4),1));assertThat(wallets.balance(u.id())).isEqualTo(9);assertThat(db.queryForObject("SELECT COUNT(*) FROM chapter_unlocks WHERE user_id=?",Integer.class,u.id())).isEqualTo(1);assertThat(catalog.content(chapter(4),u).blocks()).isNotEmpty();}
 @Test void simultaneousDifferentChaptersNeverMakeBalanceNegative()throws Exception{var u=newUser();fund(u);new TransactionTemplate(manager).execute(x->{long before=wallets.lock(u.id());wallets.post(u.id(),before,-8,"TEST","test:"+UUID.randomUUID(),"Chuẩn bị dữ liệu kiểm thử");return null;});var pool=Executors.newFixedThreadPool(2);try{List<Callable<Boolean>> work=List.of(()->unlockSafely(u.id(),chapter(5),2),()->unlockSafely(u.id(),chapter(6),1));var results=pool.invokeAll(work);assertThat(results.stream().filter(f->{try{return f.get();}catch(Exception e){throw new RuntimeException(e);}}).count()).isEqualTo(1);assertThat(wallets.balance(u.id())).isBetween(0L,1L);}finally{pool.shutdownNow();}}
 boolean unlockSafely(UUID u,UUID c,int p){try{wallets.unlock(u,c,p);return true;}catch(Problem ex){if(!ex.code.equals("INSUFFICIENT_COINS"))throw ex;return false;}}
 @Test void publicationIsModeratedAndOldRevisionRemainsReadable(){var author=newUser();var admin=users.profile("admin@chamtrang.local");var s=publishing.create(author,new PublishingService.StoryInput("Truyện kiểm tra xuất bản","Một lời giới thiệu đủ dài để kiểm tra quy trình duyệt bản thảo.","Đời sống",null));UUID cid=publishing.addChapter(s.id(),author);String text="Đây là nội dung bản đầu tiên, đủ dài để gửi duyệt, kiểm tra chữ tiếng Việt và chống script độc hại.";publishing.saveDraft(cid,author,new PublishingService.DraftInput("Chương đầu","<p>"+text+"</p><script>alert('xss')</script>",0,"PUBLIC_PREVIEW",0));assertThatThrownBy(()->catalog.story(s.id().toString(),null)).isInstanceOf(Problem.class);publishing.submit(cid,author);publishing.decide(cid,admin,true,"Đã đọc và duyệt.");var first=catalog.content(cid,null);assertThat(first.blocks().getFirst().text()).contains("bản đầu tiên").doesNotContain("alert");publishing.saveDraft(cid,author,new PublishingService.DraftInput("Tên chương đã sửa","<p>Bản chỉnh sửa có nội dung khác và vẫn đủ dài để kiểm tra trước khi gửi duyệt lại.</p>",1,"PUBLIC_PREVIEW",0));publishing.submit(cid,author);assertThat(catalog.content(cid,null).chapter().title()).isEqualTo("Chương đầu");assertThat(catalog.content(cid,null).revisionId()).isEqualTo(first.revisionId());publishing.decide(cid,admin,true,"");assertThat(catalog.content(cid,null).revisionId()).isNotEqualTo(first.revisionId());}
 @Test void annotationsValidateAnchorsAndArePrivateAndIdempotent(){var u=newUser();var c=catalog.content(chapter(1),u);var b=c.blocks().getFirst();String quote=b.text().substring(0,20);var input=new ReadingService.NoteInput(UUID.randomUUID(),chapter(1),c.revisionId(),List.of(new ReadingService.Anchor(b.id(),0,20,quote)),"Một ghi chú riêng","yellow");var a=reading.note(u,input);assertThat(reading.note(u,input).id()).isEqualTo(a.id());assertThat(reading.notes(newUser().id(),chapter(1))).isEmpty();var bad=new ReadingService.NoteInput(UUID.randomUUID(),chapter(1),c.revisionId(),List.of(new ReadingService.Anchor(b.id(),0,20,"không khớp")),"","yellow");assertThatThrownBy(()->reading.note(u,bad)).isInstanceOf(Problem.class);}
 @Test void catalogSearchIsNormalizedAndPaged(){assertThat(catalog.list("hai dua tre","",0,1)).hasSize(1);assertThat(catalog.list("hai dua tre","",0,1).getFirst().title()).isEqualTo("Hai đứa trẻ");assertThat(catalog.list("hai dua tre","",1,1)).isEmpty();assertThatThrownBy(()->catalog.list("","",0,1000)).isInstanceOf(Problem.class);}
 @Test void csrfIsRequiredAndLockedChapterDoesNotLeakThroughHttp()throws Exception{mvc.perform(post("/api/v1/auth/login").contentType("application/json").content("{\"email\":\"reader@chamtrang.local\",\"password\":\"ChamTrang!2026\"}")).andExpect(status().isForbidden());mvc.perform(get("/api/v1/chapters/"+chapter(4)+"/content")).andExpect(status().isUnauthorized()).andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("An xuống tàu"))));}
 @Test void coverMustBeNineBySixteenAndIsReencoded()throws Exception{mvc.perform(multipart("/api/v1/covers").file(image(600,600)).with(user("reader@chamtrang.local").roles("USER")).with(csrf())).andExpect(status().isBadRequest());mvc.perform(multipart("/api/v1/covers").file(image(720,1280)).with(user("reader@chamtrang.local").roles("USER")).with(csrf())).andExpect(status().isOk()).andExpect(jsonPath("$.width").value(720)).andExpect(jsonPath("$.height").value(1280));}
 MockMultipartFile image(int w,int h)throws Exception{var bytes=new ByteArrayOutputStream();ImageIO.write(new BufferedImage(w,h,BufferedImage.TYPE_INT_RGB),"png",bytes);return new MockMultipartFile("file","test.png","image/png",bytes.toByteArray());}
 @Test void avatarMustBeSquareAndIsNormalized()throws Exception{mvc.perform(multipart("/api/v1/avatars").file(image(256,512)).with(user("reader@chamtrang.local").roles("USER")).with(csrf())).andExpect(status().isBadRequest());mvc.perform(multipart("/api/v1/avatars").file(image(600,600)).with(user("reader@chamtrang.local").roles("USER")).with(csrf())).andExpect(status().isOk()).andExpect(jsonPath("$.width").value(256)).andExpect(jsonPath("$.height").value(256));}
 void parallel(int count,Callable<?> action)throws Exception{var pool=Executors.newFixedThreadPool(count);try{var jobs=new ArrayList<Callable<Object>>();for(int i=0;i<count;i++)jobs.add(()->action.call());for(var f:pool.invokeAll(jobs))f.get(20,TimeUnit.SECONDS);}finally{pool.shutdownNow();}}
}
