package vn.chamtrang.catalog;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.identity.IdentityService.Profile;
import vn.chamtrang.reading.UserNotifications;
import vn.chamtrang.common.Problem;
@Service public class ContentReportService {
 private final JdbcTemplate db;private final CatalogService catalog;private final UserNotifications notices;
 public ContentReportService(JdbcTemplate db,CatalogService catalog,UserNotifications notices){this.db=db;this.catalog=catalog;this.notices=notices;}
 public record Input(String targetKind,UUID storyId,UUID chapterId,UUID commentId,String category,String details,UUID mutationId){}
 @Transactional public UUID create(Profile user,Input in){
  if(in.targetKind()==null||!Set.of("STORY","CHAPTER","COMMENT").contains(in.targetKind())||in.category()==null||!Set.of("COPYRIGHT","SPAM","HARASSMENT","OTHER").contains(in.category())||in.details()==null||in.details().strip().length()<10||in.details().length()>2000||in.mutationId()==null||in.storyId()==null)throw Problem.bad("Chọn nội dung cần báo cáo, lý do và mô tả từ 10 đến 2.000 ký tự.");
  var story=catalog.story(in.storyId().toString(),user);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());var old=db.queryForList("SELECT * FROM content_reports WHERE reporter_id=? AND mutation_id=?",user.id(),in.mutationId());if(!old.isEmpty()){var row=old.getFirst();if(!in.storyId().equals(row.get("story_id"))||!in.targetKind().equals(row.get("target_kind"))||!Objects.equals(in.chapterId(),row.get("chapter_id"))||!Objects.equals(in.commentId(),row.get("comment_id"))||!in.category().equals(row.get("category"))||!in.details().strip().equals(row.get("details")))throw new Problem(409,"MUTATION_CONFLICT","Mã báo cáo đã dùng với nội dung khác.");return (UUID)row.get("id");}
  if(db.queryForObject("SELECT COUNT(*) FROM content_reports WHERE reporter_id=? AND created_at>?",Integer.class,user.id(),Timestamp.from(Instant.now().minusSeconds(86400)))>=5)throw new Problem(429,"RATE_LIMIT","Mỗi tài khoản gửi tối đa 5 báo cáo mỗi ngày.");String excerpt=story.title();UUID revision=null;
  switch(in.targetKind()){
   case "STORY"->{if(in.chapterId()!=null||in.commentId()!=null)throw Problem.bad("Mục tiêu báo cáo không hợp lệ.");}
   case "CHAPTER"->{if(in.chapterId()==null||in.commentId()!=null)throw Problem.bad("Chọn chương cần báo cáo.");var chapter=catalog.chapter(in.chapterId(),user);if(!chapter.storyId().equals(story.id()))throw Problem.bad("Chương không thuộc tác phẩm.");excerpt=chapter.title();revision=chapter.revisionId();}
   case "COMMENT"->{if(in.commentId()==null||in.chapterId()!=null)throw Problem.bad("Chọn bình luận cần báo cáo.");excerpt=db.queryForList("SELECT body FROM comments WHERE id=? AND story_id=? AND deleted=FALSE",String.class,in.commentId(),story.id()).stream().findFirst().orElseThrow(Problem::missing);}
  }
  UUID id=UUID.randomUUID();db.update("INSERT INTO content_reports(id,reporter_id,story_id,target_kind,chapter_id,comment_id,category,details,target_excerpt,reported_revision_id,mutation_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",id,user.id(),story.id(),in.targetKind(),in.chapterId(),in.commentId(),in.category(),in.details().strip(),excerpt,revision,in.mutationId());for(UUID agent:db.queryForList("SELECT id FROM app_users WHERE role='ADMIN' ORDER BY id LIMIT 100",UUID.class))notices.push(agent,"report-new:"+id,"system","Báo cáo nội dung mới",story.title(),"/quan-tri/bao-cao");return id;
 }
 public Object mine(UUID user){return Map.of("data",db.queryForList("SELECT id,target_kind,category,details,status,resolution,created_at,updated_at FROM content_reports WHERE reporter_id=? ORDER BY created_at DESC LIMIT 100",user));}
 public Object queue(String status,int page){if(!Set.of("all","OPEN","IN_REVIEW","RESOLVED","DISMISSED").contains(status)||page<0||page>10000)throw Problem.bad("Bộ lọc báo cáo không hợp lệ.");String filter=status.equals("all")?"":" WHERE r.status=?";var args=new ArrayList<Object>();if(!status.equals("all"))args.add(status);long total=db.queryForObject("SELECT COUNT(*) FROM content_reports r"+filter,Long.class,args.toArray());args.add(30);args.add(page*30);return Map.of("data",db.queryForList("SELECT r.*,s.title story_title,u.display_name reporter FROM content_reports r JOIN stories s ON s.id=r.story_id JOIN app_users u ON u.id=r.reporter_id"+filter+" ORDER BY r.created_at DESC,r.id DESC LIMIT ? OFFSET ?",args.toArray()),"total",total,"page",page);}
 @Transactional public void resolve(UUID id,Profile admin,int version,String status,String resolution,String action){
  if(!admin.role().equals("ADMIN"))throw new Problem(403,"FORBIDDEN","Chỉ quản trị viên được xử lý báo cáo.");var row=db.queryForList("SELECT * FROM content_reports WHERE id=? FOR UPDATE",id).stream().findFirst().orElseThrow(Problem::missing);if(((Number)row.get("version")).intValue()!=version)throw new Problem(409,"VERSION_CONFLICT","Báo cáo đã được cập nhật.");
  UUID ownerId=db.queryForObject("SELECT owner_id FROM stories WHERE id=?",UUID.class,row.get("story_id"));if(admin.id().equals(ownerId)||admin.id().equals(row.get("reporter_id")))throw new Problem(403,"SELF_REVIEW","Không tự xử lý báo cáo của mình hoặc về tác phẩm của mình.");
  if(status==null||!Set.of("IN_REVIEW","RESOLVED","DISMISSED").contains(status)||resolution==null||resolution.length()>2000||!status.equals("IN_REVIEW")&&resolution.strip().length()<10||action==null||!Set.of("NONE","HIDE_STORY","HIDE_CHAPTER","REMOVE_COMMENT").contains(action))throw Problem.bad("Chọn trạng thái và ghi kết quả xử lý tối thiểu 10 ký tự khi kết thúc.");
  if(!action.equals("NONE")&&!status.equals("RESOLVED"))throw Problem.bad("Chỉ áp dụng xử lý nội dung khi xác nhận báo cáo có cơ sở.");
  if(action.startsWith("HIDE_")){var chapters=action.equals("HIDE_STORY")?db.queryForList("SELECT id FROM chapters WHERE story_id=? ORDER BY id FOR UPDATE",UUID.class,row.get("story_id")):db.queryForList("SELECT id FROM chapters WHERE id=? FOR UPDATE",UUID.class,row.get("chapter_id"));for(UUID chapter:chapters)db.update("UPDATE chapter_releases SET status='CANCELLED',completed_at=CURRENT_TIMESTAMP WHERE chapter_id=? AND status='PENDING'",chapter);}
  if(action.equals("HIDE_STORY")){if(row.get("target_kind").equals("COMMENT"))throw Problem.bad("Báo cáo bình luận không tự ẩn cả tác phẩm.");db.update("UPDATE stories SET status='DRAFT',updated_at=CURRENT_TIMESTAMP WHERE id=?",row.get("story_id"));}
  if(action.equals("HIDE_CHAPTER")){if(!row.get("target_kind").equals("CHAPTER"))throw Problem.bad("Báo cáo không thuộc một chương.");db.update("UPDATE chapters SET status='DRAFT',updated_at=CURRENT_TIMESTAMP WHERE id=?",row.get("chapter_id"));db.update("UPDATE stories SET status=CASE WHEN EXISTS(SELECT 1 FROM chapters WHERE story_id=? AND status='PUBLISHED') THEN status ELSE 'DRAFT' END,updated_at=CURRENT_TIMESTAMP WHERE id=?",row.get("story_id"),row.get("story_id"));}
  if(action.equals("REMOVE_COMMENT")){if(!row.get("target_kind").equals("COMMENT"))throw Problem.bad("Báo cáo không thuộc bình luận.");db.update("UPDATE comments SET deleted=TRUE,body='' WHERE id=?",row.get("comment_id"));}
  db.update("UPDATE content_reports SET status=?,resolution=?,reviewed_by=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",status,resolution.strip(),admin.id(),id);
  db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),admin.id(),"CONTENT_REPORT_RESOLVED",id,status+" · "+action);
  notices.push((UUID)row.get("reporter_id"),"report:"+id+":"+(version+1),"system","Báo cáo nội dung đã được cập nhật",resolution.strip().isEmpty()?"Báo cáo đang được rà soát.":resolution.strip(),"/bao-cao");
  if(action.startsWith("HIDE_")){UUID owner=db.queryForObject("SELECT owner_id FROM stories WHERE id=?",UUID.class,row.get("story_id"));notices.push(owner,"content-hidden:"+id+":"+(version+1),"system","Nội dung của bạn đã được tạm ẩn","Một nội dung đã được tạm ẩn sau rà soát. Liên hệ hỗ trợ để được hướng dẫn xử lý.","/ho-tro");}
 }
}
