package vn.chamtrang.reading;
import java.util.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.*;
import vn.chamtrang.common.*;
import vn.chamtrang.identity.IdentityService.Profile;
@Service
public class ReadingService {
 public record Anchor(String blockId,int start,int end,String quote){}
 public record NoteInput(UUID mutationId,UUID chapterId,UUID revisionId,List<Anchor> anchors,String note,String color){}
 public record Annotation(UUID id,UUID chapterId,UUID revisionId,List<Anchor> anchors,String note,String color,String createdAt){}
 public record ProgressInput(UUID chapterId,String blockId,int version){}
 private final JdbcTemplate db;private final CatalogService catalog;private final ContentCodec codec;private final ObjectMapper json;
 public ReadingService(JdbcTemplate db,CatalogService catalog,ContentCodec codec,ObjectMapper json){this.db=db;this.catalog=catalog;this.codec=codec;this.json=json;}
 private List<Anchor> anchors(String value){try{return json.readValue(value,new TypeReference<List<Anchor>>(){});}catch(Exception e){throw new IllegalStateException(e);}}
 public List<Annotation> notes(UUID user,UUID chapter){return db.query("SELECT * FROM annotations WHERE user_id=? AND chapter_id=? AND deleted=FALSE ORDER BY created_at",(r,n)->new Annotation(Sql.uuid(r,"id"),chapter,Sql.uuid(r,"revision_id"),anchors(r.getString("anchors_json")),r.getString("note"),r.getString("color"),Sql.time(r,"created_at")),user,chapter);}
 @Transactional public Annotation note(Profile user,NoteInput input){
  if(input.mutationId()==null||input.chapterId()==null||input.revisionId()==null)throw Problem.bad("Thiếu thông tin ghi chú.");
  // Per-user lock also serializes duplicated mutations without trusting request timing.
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());
  var old=db.queryForList("SELECT id,chapter_id FROM annotations WHERE user_id=? AND mutation_id=?",user.id(),input.mutationId());
  if(!old.isEmpty())return notes(user.id(),(UUID)old.getFirst().get("chapter_id")).stream().filter(n->n.id().equals(old.getFirst().get("id"))).findFirst().orElseThrow(()->new Problem(409,"MUTATION_DELETED","Ghi chú đã bị xóa."));
  var content=catalog.content(input.chapterId(),user);if(!content.revisionId().equals(input.revisionId()))throw new Problem(409,"REVISION_CONFLICT","Chương vừa được cập nhật. Hãy tải lại trước khi ghi chú.");
  if(input.anchors()==null||input.anchors().isEmpty()||input.anchors().size()>30)throw Problem.bad("Hãy chọn một đoạn văn để ghi chú.");
  int total=0;for(var a:input.anchors()){var block=content.blocks().stream().filter(b->b.id().equals(a.blockId())).findFirst().orElseThrow(()->Problem.bad("Vị trí đoạn văn không hợp lệ."));if(a.start()<0||a.end()<=a.start()||a.end()>block.text().length()||!block.text().substring(a.start(),a.end()).equals(a.quote()))throw Problem.bad("Đoạn được chọn không khớp nội dung chương.");total+=a.end()-a.start();}if(total>5000)throw Problem.bad("Mỗi ghi chú tối đa 5.000 ký tự được tô sáng.");
  String note=input.note()==null?"":input.note().strip();if(note.length()>10000)throw Problem.bad("Ghi chú tối đa 10.000 ký tự.");String color=List.of("yellow","mint","pink").contains(input.color())?input.color():"yellow";UUID id=UUID.randomUUID();db.update("INSERT INTO annotations(id,user_id,chapter_id,revision_id,anchors_json,note,color,mutation_id) VALUES(?,?,?,?,?,?,?,?)",id,user.id(),input.chapterId(),input.revisionId(),codec.stringify(input.anchors()),note,color,input.mutationId());return notes(user.id(),input.chapterId()).stream().filter(n->n.id().equals(id)).findFirst().orElseThrow();
 }
 @Transactional public void delete(UUID user,UUID id){if(db.update("UPDATE annotations SET deleted=TRUE WHERE id=? AND user_id=?",id,user)==0)throw Problem.missing();}
 public Map<String,Object> progress(UUID user,UUID story){var list=db.query("SELECT * FROM reading_progress WHERE user_id=? AND story_id=?",(r,n)->{Map<String,Object> m=new LinkedHashMap<>();m.put("chapterId",Sql.uuid(r,"chapter_id"));m.put("blockId",r.getString("block_id"));m.put("version",r.getInt("version"));m.put("updatedAt",Sql.time(r,"updated_at"));return m;},user,story);return list.isEmpty()?Map.of("version",0):list.getFirst();}
 @Transactional public Map<String,Object> saveProgress(Profile user,UUID story,ProgressInput input){
  db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());var content=catalog.content(input.chapterId(),user);if(!content.chapter().storyId().equals(story))throw Problem.bad("Chương không thuộc truyện.");if(input.blockId()!=null&&content.blocks().stream().noneMatch(b->b.id().equals(input.blockId())))throw Problem.bad("Vị trí đọc không hợp lệ.");var current=progress(user.id(),story);int version=((Number)current.get("version")).intValue();if(version!=input.version())throw new Problem(409,"PROGRESS_CONFLICT","Vị trí đọc đã thay đổi trên một thiết bị khác.");if(version==0)db.update("INSERT INTO reading_progress(user_id,story_id,chapter_id,block_id,version) VALUES(?,?,?,?,1)",user.id(),story,input.chapterId(),input.blockId());else db.update("UPDATE reading_progress SET chapter_id=?,block_id=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND story_id=?",input.chapterId(),input.blockId(),user.id(),story);return progress(user.id(),story);
 }
 public long commentCount(UUID story){return db.queryForObject("SELECT COUNT(*) FROM comments WHERE story_id=? AND deleted=FALSE",Long.class,story);}
 public List<Map<String,Object>> comments(UUID story){return db.query("SELECT c.id,c.body,c.created_at,u.display_name FROM comments c JOIN app_users u ON u.id=c.user_id WHERE c.story_id=? ORDER BY c.created_at DESC LIMIT 50",(r,n)->Map.of("id",Sql.uuid(r,"id"),"body",r.getString("body"),"displayName",r.getString("display_name"),"createdAt",Sql.time(r,"created_at")),story);}
 @Transactional public void comment(Profile user,UUID story,String body){catalog.story(story.toString(),user);if(body==null||body.strip().length()<2||body.length()>2000)throw Problem.bad("Bình luận từ 2 đến 2.000 ký tự.");db.update("INSERT INTO comments(id,user_id,story_id,body) VALUES(?,?,?,?)",UUID.randomUUID(),user.id(),story,body.strip());}
}
