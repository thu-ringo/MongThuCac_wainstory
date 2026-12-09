package vn.chamtrang.publishing;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.*;
import vn.chamtrang.identity.IdentityService.Profile;
import vn.chamtrang.common.Problem;
@Service
public class PublishingService {
 private final JdbcTemplate db;private final CatalogService catalog;private final ContentCodec codec;private final ReviewService reviews;
 public PublishingService(JdbcTemplate db,CatalogService catalog,ContentCodec codec,ReviewService reviews){this.db=db;this.catalog=catalog;this.codec=codec;this.reviews=reviews;}
 public record StoryInput(String title,String synopsis,String genre,UUID coverId){}
 public record DraftInput(String title,String html,int version,String policy,int coinPrice){}
 public void owner(UUID story,Profile user){var row=db.queryForList("SELECT owner_id FROM stories WHERE id=?",story).stream().findFirst().orElseThrow(Problem::missing);if(!user.id().equals(row.get("owner_id")))throw new Problem(403,"NOT_OWNER","Bạn chỉ được chỉnh sửa truyện của mình.");}
 @Transactional public CatalogService.Story create(Profile user,StoryInput in){
  if(in.title()==null||in.title().strip().length()<3||in.title().length()>200)throw Problem.bad("Tên truyện từ 3 đến 200 ký tự.");if(in.synopsis()==null||in.synopsis().strip().length()<20||in.synopsis().length()>2000)throw Problem.bad("Giới thiệu từ 20 đến 2.000 ký tự.");
  String cover="/covers/thanh-pho-sau-trang-giay.svg";
  if(in.coverId()!=null)cover=db.query("SELECT file_name FROM cover_assets WHERE id=? AND owner_id=?",(r,n)->"/media/covers/"+r.getString(1),in.coverId(),user.id()).stream().findFirst().orElseThrow(()->Problem.bad("Ảnh bìa không thuộc tài khoản này."));
  UUID id=UUID.randomUUID();String slug=CatalogService.fold(in.title()).replaceAll("[^a-z0-9]+","-").replaceAll("^-|-$","");if(slug.isBlank())slug="truyen";slug=slug+"-"+id.toString().substring(0,8);
  String genre=catalog.validGenre(in.genre())?in.genre():"Văn học";
  db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status,monetized) VALUES(?,?,?,?,?,?,?,?, 'DRAFT',FALSE)",id,slug,user.id(),in.title().strip(),user.displayName(),in.synopsis().strip(),genre,cover);
  db.update("UPDATE stories SET search_text=? WHERE id=?",CatalogService.fold(in.title()+" "+user.displayName()),id);
  return catalog.story(id.toString(),user);
 }
 @Transactional public UUID addChapter(UUID story,Profile user){
  owner(story,user);db.queryForObject("SELECT id FROM stories WHERE id=? FOR UPDATE",UUID.class,story);
  int sequence=db.queryForObject("SELECT COALESCE(MAX(sequence),0)+1 FROM chapters WHERE story_id=?",Integer.class,story);UUID id=UUID.randomUUID();
  db.update("INSERT INTO chapters(id,story_id,sequence,title,status,policy,coin_price,draft_html,draft_version) VALUES(?,?,?,?,'DRAFT',?,0,'<p></p>',0)",id,story,sequence,"Chương "+sequence,sequence<=3?"PUBLIC_PREVIEW":"MEMBER_FREE");return id;
 }
 public Map<String,Object> draft(UUID chapter,Profile user){var c=db.queryForList("SELECT * FROM chapters WHERE id=?",chapter).stream().findFirst().orElseThrow(Problem::missing);owner((UUID)c.get("story_id"),user);return Map.of("id",c.get("id"),"title",c.get("draft_title")==null?c.get("title"):c.get("draft_title"),"html",c.get("draft_html"),"version",c.get("draft_version"),"policy",c.get("policy"),"coinPrice",c.get("coin_price"),"status",c.get("review_status"));}
 @Transactional public Map<String,Object> saveDraft(UUID chapter,Profile user,DraftInput in){
  var c=db.queryForList("SELECT * FROM chapters WHERE id=? FOR UPDATE",chapter).stream().findFirst().orElseThrow(Problem::missing);owner((UUID)c.get("story_id"),user);
  if("SUBMITTED".equals(c.get("review_status")))throw new Problem(409,"UNDER_REVIEW","Bản nháp đang chờ duyệt, chưa thể chỉnh sửa.");
  if(((Number)c.get("draft_version")).intValue()!=in.version())throw new Problem(412,"REVISION_CONFLICT","Bản nháp đã thay đổi ở cửa sổ khác. Hãy tải lại trước khi sửa tiếp.");
  if(in.title()==null||in.title().isBlank()||in.title().length()>200)throw Problem.bad("Tên chương từ 1 đến 200 ký tự.");var encoded=codec.encode(chapter,in.html());
  int seq=((Number)c.get("sequence")).intValue();String policy=seq<=3?"PUBLIC_PREVIEW":"COIN".equals(in.policy())?"COIN":"MEMBER_FREE";int price=policy.equals("COIN")?in.coinPrice():0;
  if(policy.equals("COIN")&&(price<1||price>2))throw Problem.bad("Giá chương là 1 hoặc 2 xu.");
  // Live pricing changes only on moderation approval; draft pricing is submitted alongside content.
  if("PUBLISHED".equals(c.get("status"))&&(!c.get("policy").equals(policy)||((Number)c.get("coin_price")).intValue()!=price))throw Problem.bad("Bản đã phát hành giữ nguyên chính sách giá. Hãy gửi yêu cầu cho quản trị viên để thay đổi.");
  db.update("UPDATE chapters SET draft_title=?,draft_html=?,draft_version=draft_version+1,policy=?,coin_price=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",in.title().strip(),encoded.html(),policy,price,chapter);return Map.of("version",in.version()+1,"characters",encoded.characters(),"saved",true);
 }
 @Transactional public void submit(UUID chapter,Profile user){var c=db.queryForList("SELECT * FROM chapters WHERE id=? FOR UPDATE",chapter).stream().findFirst().orElseThrow(Problem::missing);owner((UUID)c.get("story_id"),user);if("SUBMITTED".equals(c.get("review_status")))throw new Problem(409,"UNDER_REVIEW","Bản thảo đã được gửi kiểm duyệt.");if(codec.encode(chapter,(String)c.get("draft_html")).characters()<50)throw Problem.bad("Chương cần ít nhất 50 ký tự trước khi gửi duyệt.");reviews.snapshot(c);db.update("UPDATE chapters SET review_status='SUBMITTED',status=CASE WHEN published_revision IS NULL THEN 'SUBMITTED' ELSE status END,review_note=NULL WHERE id=?",chapter);audit(user.id(),"SUBMIT",chapter,"");}
 public List<Map<String,Object>> queue(){return db.queryForList("SELECT c.id,COALESCE(c.draft_title,c.title) title,c.sequence,c.policy,c.coin_price,c.draft_html,s.title story_title,s.author_name,s.genre,c.updated_at FROM chapters c JOIN stories s ON c.story_id=s.id WHERE c.review_status='SUBMITTED' ORDER BY c.updated_at LIMIT 100");}
 @Transactional public void decide(UUID chapter,Profile admin,boolean approve,String note){decide(chapter,admin,approve,note,null);}
 @Transactional public void decide(UUID chapter,Profile admin,boolean approve,String note,UUID expectedRound){
  if(!admin.role().equals("ADMIN"))throw new Problem(403,"FORBIDDEN","Chỉ quản trị viên được duyệt.");
  var c=db.queryForList("SELECT c.*,s.source_url,s.owner_id FROM chapters c JOIN stories s ON s.id=c.story_id WHERE c.id=? FOR UPDATE",chapter).stream().findFirst().orElseThrow(Problem::missing);
  if(!c.get("review_status").equals("SUBMITTED"))throw new Problem(409,"NOT_SUBMITTED","Chương không ở trạng thái chờ duyệt.");
  if(admin.id().equals(c.get("owner_id")))throw Problem.bad("Không tự kiểm duyệt tác phẩm của chính mình.");
  reviews.finish(c,expectedRound,admin,approve,note);
  if(!approve){db.update("UPDATE chapters SET review_status='CHANGES_REQUESTED',status=CASE WHEN published_revision IS NULL THEN 'CHANGES_REQUESTED' ELSE status END,review_note=? WHERE id=?",note==null?"Vui lòng rà soát nội dung.":note,chapter);audit(admin.id(),"REQUEST_CHANGES",chapter,note);return;}
  if(c.get("source_url")!=null&&c.get("policy").equals("COIN"))throw Problem.bad("Nội dung nguồn mở mẫu không được chuyển thành chương tính xu.");
  var encoded=codec.encode(chapter,(String)c.get("draft_html"));UUID rev=UUID.randomUUID();db.update("INSERT INTO chapter_revisions(id,chapter_id,html_body,blocks_json,char_count,checksum) VALUES(?,?,?,?,?,?)",rev,chapter,encoded.html(),codec.stringify(encoded.blocks()),encoded.characters(),encoded.checksum());
  db.update("UPDATE chapters SET title=COALESCE(draft_title,title),status='PUBLISHED',review_status='APPROVED',published_revision=?,review_note=NULL WHERE id=?",rev,chapter);db.update("UPDATE stories SET status='PUBLISHED',monetized=CASE WHEN EXISTS(SELECT 1 FROM chapters WHERE story_id=? AND policy='COIN' AND status='PUBLISHED') THEN TRUE ELSE FALSE END,updated_at=CURRENT_TIMESTAMP WHERE id=?",c.get("story_id"),c.get("story_id"));audit(admin.id(),"PUBLISH",chapter,note);
 }
 private void audit(UUID actor,String action,UUID target,String detail){db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),actor,action,target,detail==null?"":detail);}
}
