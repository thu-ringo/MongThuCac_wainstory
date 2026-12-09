package vn.chamtrang.publishing;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import vn.chamtrang.catalog.ContentCodec;
import vn.chamtrang.identity.IdentityService.Profile;
import vn.chamtrang.common.Problem;

@Service
public class ReviewService {
 private final JdbcTemplate db;private final ContentCodec codec;private final ObjectMapper json;
 public ReviewService(JdbcTemplate db,ContentCodec codec,ObjectMapper json){this.db=db;this.codec=codec;this.json=json;}
 public record Anchor(String blockId,int start,int end,String quote){}
 public record CommentInput(UUID roundId,List<Anchor> anchors,String body,String color){}
 public record ReplyInput(String reply,boolean addressed){}
 private Map<String,Object> chapter(UUID id,Profile user){var c=db.queryForList("SELECT c.*,s.owner_id,s.title story_title,s.author_name FROM chapters c JOIN stories s ON s.id=c.story_id WHERE c.id=? FOR UPDATE",id).stream().findFirst().orElseThrow(Problem::missing);if(!user.role().equals("ADMIN")&&!user.id().equals(c.get("owner_id")))throw new Problem(403,"NOT_OWNER","Bạn không có quyền xem bản thảo này.");return c;}
 /** Caller holds the chapter lock. The submitted text is immutable for this review round. */
 public UUID snapshot(Map<String,Object> c){var encoded=codec.encode((UUID)c.get("id"),(String)c.get("draft_html"));UUID id=UUID.randomUUID();int round=db.queryForObject("SELECT COALESCE(MAX(round_number),0)+1 FROM review_rounds WHERE chapter_id=?",Integer.class,c.get("id"));db.update("INSERT INTO review_rounds(id,chapter_id,round_number,draft_version,title,html_body,blocks_json,checksum) VALUES(?,?,?,?,?,?,?,?)",id,c.get("id"),round,c.get("draft_version"),c.get("draft_title")==null?c.get("title"):c.get("draft_title"),encoded.html(),codec.stringify(encoded.blocks()),encoded.checksum());return id;}
 private Map<String,Object> latest(Map<String,Object> c){var rows=db.queryForList("SELECT * FROM review_rounds WHERE chapter_id=? ORDER BY round_number DESC LIMIT 1",c.get("id"));if(rows.isEmpty()&&"SUBMITTED".equals(c.get("review_status"))){UUID id=snapshot(c);return db.queryForMap("SELECT * FROM review_rounds WHERE id=?",id);}return rows.isEmpty()?null:rows.getFirst();}
 @Transactional public Map<String,Object> feedback(UUID chapter,UUID round,Profile user){
  var c=chapter(chapter,user);var latest=latest(c);var result=new LinkedHashMap<String,Object>();result.put("chapterId",chapter);result.put("storyTitle",c.get("story_title"));result.put("authorName",c.get("author_name"));result.put("currentStatus",c.get("review_status"));result.put("rounds",db.queryForList("SELECT id,round_number,status,created_at,decided_at FROM review_rounds WHERE chapter_id=? ORDER BY round_number DESC LIMIT 50",chapter));
  Map<String,Object> chosen=round==null?latest:db.queryForList("SELECT * FROM review_rounds WHERE id=? AND chapter_id=?",round,chapter).stream().findFirst().orElseThrow(Problem::missing);
  if(chosen==null){result.put("round",null);result.put("comments",List.of());return result;}
  var visible=new LinkedHashMap<String,Object>(chosen);visible.remove("html_body");visible.remove("blocks_json");visible.put("blocks",codec.blocks((String)chosen.get("blocks_json")));result.put("round",visible);
  var comments=db.queryForList("SELECT c.*,u.display_name reviewer_name FROM review_comments c JOIN app_users u ON u.id=c.reviewer_id WHERE c.round_id=? ORDER BY c.created_at,c.id",chosen.get("id"));
  for(var row:comments){row.put("anchors",anchors((String)row.remove("anchors_json")));}result.put("comments",comments);result.put("latestRoundId",latest==null?null:latest.get("id"));return result;
 }
 private List<Anchor> anchors(String raw){try{return json.readValue(raw,new TypeReference<List<Anchor>>(){});}catch(Exception e){throw new IllegalStateException(e);}}
 @Transactional public Map<String,Object> add(UUID chapter,CommentInput in,Profile admin){
  if(!admin.role().equals("ADMIN"))throw new Problem(403,"FORBIDDEN","Chỉ quản trị viên được phản hồi bản thảo.");var c=chapter(chapter,admin);if(c.get("owner_id").equals(admin.id()))throw Problem.bad("Không tự kiểm duyệt tác phẩm của mình.");var round=verify(c,in.roundId());
  if(in.roundId()==null||in.body()==null||in.body().strip().isEmpty()||in.body().length()>1500||in.color()==null||!Set.of("yellow","pink","purple").contains(in.color())||in.anchors()==null||in.anchors().isEmpty()||in.anchors().size()>12)throw Problem.bad("Chọn đoạn văn và nhập nhận xét tối đa 1.500 ký tự.");
  var blocks=codec.blocks((String)round.get("blocks_json"));int count=0;
  for(var a:in.anchors()){if(a==null||a.blockId()==null||a.quote()==null)throw Problem.bad("Đoạn đánh dấu không hợp lệ.");String text=blocks.stream().filter(b->b.id().equals(a.blockId())).map(ContentCodec.Block::text).findFirst().orElseThrow(()->Problem.bad("Đoạn văn không thuộc bản gửi duyệt."));if(a.start()<0||a.end()<=a.start()||a.end()>text.length()||!text.substring(a.start(),a.end()).equals(a.quote()))throw Problem.bad("Vị trí đánh dấu không khớp nội dung bản gửi duyệt.");count+=a.end()-a.start();}
  if(count>10000)throw Problem.bad("Mỗi nhận xét chọn tối đa 10.000 ký tự.");
  db.update("INSERT INTO review_comments(id,round_id,reviewer_id,anchors_json,body,color) VALUES(?,?,?,?,?,?)",UUID.randomUUID(),round.get("id"),admin.id(),codec.stringify(in.anchors()),in.body().strip(),in.color());return feedback(chapter,in.roundId(),admin);
 }
 private Map<String,Object> verify(Map<String,Object> c,UUID expected){var r=latest(c);if(!"SUBMITTED".equals(c.get("review_status"))||r==null||!"SUBMITTED".equals(r.get("status")))throw new Problem(409,"NOT_SUBMITTED","Chương không ở trạng thái chờ duyệt.");if(expected!=null&&!expected.equals(r.get("id")))throw new Problem(409,"STALE_REVIEW","Tác giả đã gửi một bản mới. Hãy tải lại bản thảo.");if(!r.get("draft_version").equals(c.get("draft_version"))||!r.get("checksum").equals(codec.encode((UUID)c.get("id"),(String)c.get("draft_html")).checksum()))throw new Problem(409,"STALE_REVIEW","Nội dung bản thảo đã thay đổi, không thể duyệt bản này.");return r;}
 public void finish(Map<String,Object> chapter,UUID expected,Profile admin,boolean approved,String summary){var r=verify(chapter,expected);if(summary!=null&&summary.length()>2000)throw Problem.bad("Ghi chú kiểm duyệt tối đa 2.000 ký tự.");if(!approved&&(summary==null||summary.isBlank())&&db.queryForObject("SELECT COUNT(*) FROM review_comments WHERE round_id=?",Long.class,r.get("id"))==0)throw Problem.bad("Ghi nhận xét hoặc đánh dấu đoạn cần sửa trước khi trả bản thảo.");db.update("UPDATE review_rounds SET status=?,summary=?,reviewer_id=?,decided_at=CURRENT_TIMESTAMP WHERE id=?",approved?"APPROVED":"CHANGES_REQUESTED",summary==null?"":summary,admin.id(),r.get("id"));}
 @Transactional public Object remove(UUID chapter,UUID comment,Profile admin){if(!admin.role().equals("ADMIN"))throw new Problem(403,"FORBIDDEN","Chỉ quản trị viên được xóa nhận xét của mình.");var c=chapter(chapter,admin);var r=verify(c,null);if(db.update("DELETE FROM review_comments WHERE id=? AND round_id=? AND reviewer_id=?",comment,r.get("id"),admin.id())==0)throw Problem.missing();return feedback(chapter,(UUID)r.get("id"),admin);}
 @Transactional public Object reply(UUID chapter,UUID comment,ReplyInput in,Profile user){var c=chapter(chapter,user);if(!c.get("owner_id").equals(user.id()))throw new Problem(403,"NOT_OWNER","Chỉ tác giả được cập nhật phản hồi của mình.");if(in.reply()==null||in.reply().length()>1500)throw Problem.bad("Phản hồi tối đa 1.500 ký tự.");var row=db.queryForList("SELECT c.round_id FROM review_comments c JOIN review_rounds r ON r.id=c.round_id WHERE c.id=? AND r.chapter_id=?",comment,chapter).stream().findFirst().orElseThrow(Problem::missing);db.update("UPDATE review_comments SET author_reply=?,addressed=? WHERE id=?",in.reply().strip(),in.addressed(),comment);return feedback(chapter,(UUID)row.get("round_id"),user);}
}
