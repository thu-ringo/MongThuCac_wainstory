package vn.chamtrang;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import vn.chamtrang.catalog.*;
import vn.chamtrang.publishing.*;
import vn.chamtrang.identity.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:editorial;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.storage-path=./target/editorial-covers"}) @AutoConfigureMockMvc
class EditorialReviewIntegrationTest {
 @Autowired IdentityService users;@Autowired PublishingService publishing;@Autowired ReviewService reviews;@Autowired CatalogService catalog;@Autowired MockMvc mvc;
 @Test @SuppressWarnings("unchecked") void feedbackIsVersionedPrivateAndPublishedOnlyAfterApproval()throws Exception {
  var author=users.register(UUID.randomUUID()+"@example.test","Tác giả kiểm thử","Testing!2026pass");var admin=users.profile("admin@chamtrang.local");
  var story=publishing.create(author,new PublishingService.StoryInput("Tác phẩm biên tập","Một lời giới thiệu đủ dài để kiểm tra luồng biên tập hai chiều.","Đời sống",null));UUID id=publishing.addChapter(story.id(),author);
  String text="🌸 Một đoạn văn tiếng Việt còn cần chỉnh sửa cách diễn đạt, nhưng đã đủ dài để gửi kiểm duyệt.";
  publishing.saveDraft(id,author,new PublishingService.DraftInput("Chương biên tập","<p>"+text+"</p>",0,"PUBLIC_PREVIEW",0));publishing.submit(id,author);
  var feedback=reviews.feedback(id,null,admin);var round=(Map<String,Object>)feedback.get("round");UUID first=(UUID)round.get("id");var block=((List<ContentCodec.Block>)round.get("blocks")).getFirst();int start=block.text().indexOf("cần chỉnh sửa");var anchor=new ReviewService.Anchor(block.id(),start,start+"cần chỉnh sửa".length(),"cần chỉnh sửa");
  reviews.add(id,new ReviewService.CommentInput(first,List.of(anchor),"Diễn đạt rõ tâm trạng nhân vật hơn.","yellow"),admin);
  assertThatThrownBy(()->reviews.add(id,new ReviewService.CommentInput(first,List.of(new ReviewService.Anchor(block.id(),0,2,"sai")),"Sai vị trí","pink"),admin)).isInstanceOf(Problem.class);
  assertThatThrownBy(()->catalog.content(id,null)).isInstanceOf(Problem.class);
  publishing.decide(id,admin,false,"Hãy chỉnh sửa đoạn được đánh dấu rồi gửi lại.",first);
  var returned=reviews.feedback(id,null,author);var comment=((List<Map<String,Object>>)returned.get("comments")).getFirst();UUID commentId=(UUID)comment.get("id");reviews.reply(id,commentId,new ReviewService.ReplyInput("Đã viết lại câu cho rõ ý.",true),author);
  mvc.perform(get("/api/v1/author/chapters/"+id+"/review-feedback").with(user("reader@chamtrang.local").roles("USER"))).andExpect(status().isForbidden());
  String revised="Nội dung đã được viết lại để làm rõ tâm trạng nhân vật, đủ dài và sẵn sàng gửi lại cho quản trị viên.";
  publishing.saveDraft(id,author,new PublishingService.DraftInput("Chương biên tập","<p>"+revised+"</p>",1,"PUBLIC_PREVIEW",0));publishing.submit(id,author);
  var second=(Map<String,Object>)reviews.feedback(id,null,admin).get("round");UUID secondId=(UUID)second.get("id");assertThat(secondId).isNotEqualTo(first);assertThat(second.get("round_number")).isEqualTo(2);
  assertThat((List<?>)reviews.feedback(id,null,author).get("comments")).isEmpty();assertThat((List<?>)reviews.feedback(id,first,author).get("comments")).hasSize(1);
  assertThatThrownBy(()->publishing.decide(id,admin,true,"",first)).isInstanceOfSatisfying(Problem.class,p->assertThat(p.code).isEqualTo("STALE_REVIEW"));
  assertThatThrownBy(()->catalog.content(id,null)).isInstanceOf(Problem.class);publishing.decide(id,admin,true,"Đã đạt yêu cầu.",secondId);assertThat(catalog.content(id,null).blocks().getFirst().text()).isEqualTo(revised);
  mvc.perform(get("/api/v1/me/notifications").with(user(author.email()).roles("USER"))).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(2));
 }
 @Test @SuppressWarnings("unchecked") void reviewCannotBeReturnedWithoutActionableFeedback(){var author=users.register(UUID.randomUUID()+"@example.test","Tác giả","Testing!2026pass");var admin=users.profile("admin@chamtrang.local");var story=publishing.create(author,new PublishingService.StoryInput("Chương kiểm tra phản hồi","Nội dung giới thiệu cho tác phẩm kiểm tra phản hồi bắt buộc.","Văn học",null));UUID id=publishing.addChapter(story.id(),author);publishing.saveDraft(id,author,new PublishingService.DraftInput("Chương một","<p>Nội dung chương kiểm tra đủ dài để gửi kiểm duyệt và kiểm tra việc bắt buộc ghi phản hồi.</p>",0,"PUBLIC_PREVIEW",0));publishing.submit(id,author);UUID round=(UUID)((Map<String,Object>)reviews.feedback(id,null,admin).get("round")).get("id");assertThatThrownBy(()->publishing.decide(id,admin,false,"",round)).isInstanceOf(Problem.class);assertThat(((Map<String,Object>)reviews.feedback(id,null,admin).get("round")).get("status")).isEqualTo("SUBMITTED");assertThatThrownBy(()->reviews.add(id,new ReviewService.CommentInput(round,List.of(),"abc","yellow"),author)).isInstanceOf(Problem.class);}

 @Test void internalEditorialSummaryNeverLeaksThroughThePublishedChapter(){var author=users.register(UUID.randomUUID()+"@example.test","Tác giả riêng tư","Testing!2026pass");var admin=users.profile("admin@chamtrang.local");var story=publishing.create(author,new PublishingService.StoryInput("Kiểm tra riêng tư biên tập","Giới thiệu tác phẩm kiểm tra ghi chú nội bộ không xuất hiện công khai.","Văn học",null));UUID id=publishing.addChapter(story.id(),author);publishing.saveDraft(id,author,new PublishingService.DraftInput("Chương riêng tư","<p>Nội dung bản đầu tiên đầy đủ để gửi duyệt, công bố và kiểm tra quyền xem nhận xét biên tập.</p>",0,"PUBLIC_PREVIEW",0));publishing.submit(id,author);publishing.decide(id,admin,true,"");publishing.saveDraft(id,author,new PublishingService.DraftInput("Chương riêng tư","<p>Bản chỉnh sửa mới chỉ được người viết và quản trị xem trước khi được duyệt và xuất bản chính thức.</p>",1,"PUBLIC_PREVIEW",0));publishing.submit(id,author);publishing.decide(id,admin,false,"Nhận xét nội bộ: cần chỉnh sửa cách diễn đạt.");assertThat(catalog.chapter(id,null).reviewNote()).isNull();assertThat(catalog.content(id,null).chapter().reviewNote()).isNull();assertThat(catalog.chapter(id,author).reviewNote()).contains("Nhận xét nội bộ");}
}
