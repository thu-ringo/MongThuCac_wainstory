package vn.chamtrang;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import vn.chamtrang.catalog.*;
import vn.chamtrang.identity.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:workspace;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.storage-path=./target/workspace-covers"})
@AutoConfigureMockMvc
class WorkspaceIntegrationTest {
 @Autowired MockMvc mvc;@Autowired IdentityService users;@Autowired CatalogService catalog;@Autowired WorkspaceController workspace;@Autowired ProfileService profiles;
 @Test void taxonomyChangesRequireAdministrationAndUseVersions()throws Exception{
  String body="{\"kind\":\"GENRE\",\"name\":\"Thử nghiệm danh mục\",\"description\":\"Mô tả danh mục\",\"icon\":\"book\",\"color\":\"#895685\",\"version\":0}";
  mvc.perform(post("/api/v1/admin/taxonomy").with(user("reader@chamtrang.local").roles("USER")).with(csrf()).contentType("application/json").content(body)).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/admin/taxonomy").with(user("admin@chamtrang.local").roles("ADMIN")).with(csrf()).contentType("application/json").content(body)).andExpect(status().isOk());
  assertThat(catalog.validGenre("Thử nghiệm danh mục")).isTrue();
  mvc.perform(post("/api/v1/admin/taxonomy").with(user("admin@chamtrang.local").roles("ADMIN")).with(csrf()).contentType("application/json").content(body)).andExpect(status().isBadRequest());
  mvc.perform(get("/api/v1/stories/taxonomy")).andExpect(status().isOk()).andExpect(jsonPath("$.data").isArray());
 }
 @Test void administrationAndWritingHaveSeparateCapabilities()throws Exception{
  mvc.perform(get("/api/v1/author/stories").with(user("admin@chamtrang.local").roles("ADMIN"))).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/admin/workspace").with(user("reader@chamtrang.local").roles("USER"))).andExpect(status().isForbidden());
  var response=mvc.perform(get("/api/v1/admin/workspace").with(user("admin@chamtrang.local").roles("ADMIN"))).andExpect(status().isOk()).andExpect(jsonPath("$.users").isArray()).andExpect(jsonPath("$.totals.users").isNumber()).andReturn().getResponse().getContentAsString();
  assertThat(response).doesNotContain("password_hash","otp_hash");
 }
 @Test void personalLibraryFavoritesAndSupportAreScopedToTheUser()throws Exception{
  var account=users.register(UUID.randomUUID()+"@example.test","Người kiểm thử","Testing!2026pass");
  String story=catalog.list("","",0,1).getFirst().id().toString();
  for(int i=0;i<2;i++)mvc.perform(post("/api/v1/me/favorites/"+story).with(user(account.email()).roles("USER")).with(csrf())).andExpect(status().isOk());
  mvc.perform(get("/api/v1/me/reading-library").with(user(account.email()).roles("USER"))).andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1)).andExpect(jsonPath("$.data[0].favorite").value(true));
  mvc.perform(post("/api/v1/me/support").with(user(account.email()).roles("USER")).with(csrf()).contentType("application/json").content("{\"subject\":\"Kiểm tra hỗ trợ\",\"body\":\"Tôi cần kiểm tra trạng thái yêu cầu hỗ trợ.\",\"category\":\"technical\"}")).andExpect(status().isOk());
  mvc.perform(get("/api/v1/me/support").with(user(account.email()).roles("USER"))).andExpect(jsonPath("$.data.length()").value(1));
  mvc.perform(get("/api/v1/me/notifications").with(user(account.email()).roles("USER"))).andExpect(status().isOk()).andExpect(jsonPath("$.data[0].category").value("system"));
  mvc.perform(get("/api/v1/me/support").with(user("admin@chamtrang.local").roles("ADMIN"))).andExpect(jsonPath("$.data.length()").value(0));
 }
 @Test void discoveryFiltersAndRatingUpdatesAreValidated()throws Exception{
  mvc.perform(get("/api/v1/stories/discover?length=short&price=free&sort=title")).andExpect(status().isOk()).andExpect(jsonPath("$.total").isNumber());
  mvc.perform(get("/api/v1/stories/discover?sort=invalid")).andExpect(status().isBadRequest());
  var account=users.register(UUID.randomUUID()+"@example.test","Người đánh giá","Testing!2026pass");String id=catalog.list("","",0,1).getFirst().id().toString();
  for(int stars:new int[]{5,4})mvc.perform(post("/api/v1/stories/"+id+"/rating").with(user(account.email()).roles("USER")).with(csrf()).contentType("application/json").content("{\"stars\":"+stars+"}")).andExpect(status().isOk()).andExpect(jsonPath("$.rating_count").value(1)).andExpect(jsonPath("$.myRating").value(stars));
  mvc.perform(post("/api/v1/stories/"+id+"/rating").with(user(account.email()).roles("USER")).with(csrf()).contentType("application/json").content("{\"stars\":6}")).andExpect(status().isBadRequest());
 }
 @Test void statisticsAreAdminOnly()throws Exception {
  mvc.perform(get("/api/v1/admin/analytics").with(user("reader@chamtrang.local").roles("USER"))).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/author/analytics").with(user("author@chamtrang.local").roles("USER"))).andExpect(status().isForbidden());
  mvc.perform(get("/api/v1/admin/analytics").with(user("admin@chamtrang.local").roles("ADMIN"))).andExpect(status().isOk());
 }
 @Test void rankingsArePublicAndFiltersAreValidated()throws Exception{
  mvc.perform(get("/api/v1/stories/rankings?period=week&metric=reads")).andExpect(status().isOk()).andExpect(jsonPath("$.data").isArray());
  mvc.perform(get("/api/v1/stories/rankings?period=month&metric=saves")).andExpect(status().isOk());
  mvc.perform(get("/api/v1/stories/rankings?period=invalid")).andExpect(status().isBadRequest());
 }
 @Test void authorNotesRequireOwnershipAndVersion(){
  var author=users.profile("author@chamtrang.local");var id=catalog.story("thanh-pho-sau-trang-giay",author).id();
  java.security.Principal owner=()->author.email();
  var notes=workspace.saveNotes(id,new WorkspaceController.Notes("An: nhân vật chính","Đăng tối thứ bảy",0),owner);
  assertThat(notes.version()).isEqualTo(1);assertThat(workspace.notes(id,owner).characters()).contains("An");
  assertThatThrownBy(()->workspace.saveNotes(id,new WorkspaceController.Notes("old","",0),owner)).isInstanceOf(Problem.class);
  assertThatThrownBy(()->workspace.notes(id,()->"reader@chamtrang.local")).isInstanceOfSatisfying(Problem.class,e->assertThat(e.status).isEqualTo(403));
 }
 @Test void profileExtraFieldsPersistAndRejectUnsafeLinks(){
  var user=users.register(UUID.randomUUID()+"@example.test","Bạn đọc","Testing!2026pass");
  var original=profiles.get(user.email());
  var input=new ProfileService.Input(user.displayName(),user.handle(),"","",List.of(),null,null,original.version(),Map.of("phone","0900000000","birthday","2000-01-01","website","https://example.com"));
  var saved=profiles.update(user.email(),input);assertThat(saved.details()).containsEntry("phone","0900000000");
  var invalid=new ProfileService.Input(user.displayName(),user.handle(),"","",List.of(),null,null,saved.version(),Map.of("website","javascript:alert(1)"));
  assertThatThrownBy(()->profiles.update(user.email(),invalid)).isInstanceOf(Problem.class);
  assertThat(profiles.get(user.email()).version()).isEqualTo(saved.version());
 }
}
