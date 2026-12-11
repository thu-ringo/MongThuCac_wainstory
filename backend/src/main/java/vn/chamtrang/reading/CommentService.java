package vn.chamtrang.reading;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.CatalogService;
import vn.chamtrang.common.*;
import vn.chamtrang.identity.IdentityService.Profile;

@Service public class CommentService {
 private final JdbcTemplate db;private final CatalogService catalog;private final UserNotifications notices;
 public CommentService(JdbcTemplate db,CatalogService catalog,UserNotifications notices){this.db=db;this.catalog=catalog;this.notices=notices;}
 public Object page(UUID story,Profile user,UUID parent,UUID before){
  catalog.story(story.toString(),user);UUID uid=user==null?null:user.id();String filter="c.story_id=? AND "+(parent==null?"c.parent_id IS NULL AND (c.deleted=FALSE OR EXISTS(SELECT 1 FROM comments r WHERE r.parent_id=c.id AND r.deleted=FALSE))":"c.parent_id=? AND c.deleted=FALSE");var args=new ArrayList<Object>();args.add(story);if(parent!=null){if(db.queryForObject("SELECT COUNT(*) FROM comments WHERE id=? AND story_id=? AND parent_id IS NULL",Integer.class,parent,story)!=1)throw Problem.missing();args.add(parent);}
  if(before!=null){var anchor=db.queryForList("SELECT created_at,parent_id FROM comments WHERE id=? AND story_id=?",before,story).stream().findFirst().orElseThrow(Problem::missing);if(!Objects.equals(parent,anchor.get("parent_id")))throw Problem.bad("Con trỏ không thuộc luồng bình luận.");filter+=" AND (c.created_at<? OR (c.created_at=? AND c.id<?))";args.add(anchor.get("created_at"));args.add(anchor.get("created_at"));args.add(before);}
  var parameters=new ArrayList<Object>();parameters.add(uid);parameters.addAll(args);
  var rows=db.query("SELECT c.*,u.display_name,(SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id=c.id) likes,(SELECT COUNT(*) FROM comment_likes l WHERE l.comment_id=c.id AND l.user_id=?) my_like,(SELECT COUNT(*) FROM comments r WHERE r.parent_id=c.id AND r.deleted=FALSE) replies FROM comments c JOIN app_users u ON u.id=c.user_id WHERE "+filter+" ORDER BY c.created_at DESC,c.id DESC LIMIT 51",(r,n)->{var row=new LinkedHashMap<String,Object>();boolean deleted=r.getBoolean("deleted");row.put("id",Sql.uuid(r,"id"));row.put("body",deleted?"Bình luận đã được xóa.":r.getString("body"));row.put("displayName",r.getString("display_name"));row.put("createdAt",Sql.time(r,"created_at"));row.put("parentId",Sql.uuid(r,"parent_id"));row.put("deleted",deleted);row.put("likes",r.getLong("likes"));row.put("liked",r.getLong("my_like")>0);row.put("replyCount",r.getLong("replies"));row.put("canDelete",!deleted&&user!=null&&(user.role().equals("ADMIN")||user.id().equals(Sql.uuid(r,"user_id"))));return row;},parameters.toArray());
  boolean more=rows.size()>50;var visible=more?rows.subList(0,50):rows;var out=new LinkedHashMap<String,Object>();out.put("data",visible);out.put("total",db.queryForObject("SELECT COUNT(*) FROM comments WHERE story_id=? AND deleted=FALSE",Long.class,story));out.put("nextCursor",more?visible.getLast().get("id"):null);return out;
 }
 @Transactional public UUID add(Profile user,UUID story,String text,UUID parent,UUID mutation){
  var work=catalog.story(story.toString(),user);if(text==null||text.strip().length()<2||text.length()>2000||mutation==null)throw Problem.bad("Bình luận từ 2 đến 2.000 ký tự và cần mã yêu cầu.");text=text.strip();db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());
  var old=db.queryForList("SELECT id,story_id,parent_id,body FROM comments WHERE user_id=? AND mutation_id=?",user.id(),mutation);if(!old.isEmpty()){var r=old.getFirst();if(!story.equals(r.get("story_id"))||!Objects.equals(parent,r.get("parent_id"))||!text.equals(r.get("body")))throw new Problem(409,"MUTATION_CONFLICT","Mã bình luận đã được dùng với nội dung khác.");return (UUID)r.get("id");}
  Map<String,Object> root=null;if(parent!=null)root=db.queryForList("SELECT user_id FROM comments WHERE id=? AND story_id=? AND parent_id IS NULL AND deleted=FALSE",parent,story).stream().findFirst().orElseThrow(()->Problem.bad("Không thể trả lời bình luận đã xóa hoặc thuộc tác phẩm khác."));
  UUID id=UUID.randomUUID();db.update("INSERT INTO comments(id,user_id,story_id,body,parent_id,mutation_id) VALUES(?,?,?,?,?,?)",id,user.id(),story,text,parent,mutation);
  if(root!=null&&!user.id().equals(root.get("user_id"))&&!work.ownerId().equals(root.get("user_id")))notices.push((UUID)root.get("user_id"),"comment-reply:"+id,"comment",user.displayName()+" đã trả lời bình luận",text.substring(0,Math.min(280,text.length())),"/truyen/"+work.slug());return id;
 }
 @Transactional public Object like(Profile user,UUID story,UUID id,boolean liked){
  var work=catalog.story(story.toString(),user);db.queryForObject("SELECT id FROM app_users WHERE id=? FOR UPDATE",UUID.class,user.id());var c=db.queryForList("SELECT user_id FROM comments WHERE id=? AND story_id=? AND deleted=FALSE",id,story).stream().findFirst().orElseThrow(Problem::missing);
  if(liked){int changed=db.update("INSERT INTO comment_likes(comment_id,user_id) SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM comment_likes WHERE comment_id=? AND user_id=?)",id,user.id(),id,user.id());if(changed>0&&!user.id().equals(c.get("user_id")))notices.push((UUID)c.get("user_id"),"comment-like:"+id+":"+user.id(),"comment",user.displayName()+" đã thích bình luận của bạn",work.title(),"/truyen/"+work.slug());}else db.update("DELETE FROM comment_likes WHERE comment_id=? AND user_id=?",id,user.id());
  return Map.of("liked",liked,"likes",db.queryForObject("SELECT COUNT(*) FROM comment_likes WHERE comment_id=?",Long.class,id));
 }
 @Transactional public void remove(Profile user,UUID story,UUID id){catalog.story(story.toString(),user);var row=db.queryForList("SELECT user_id FROM comments WHERE id=? AND story_id=? FOR UPDATE",id,story).stream().findFirst().orElseThrow(Problem::missing);if(!user.role().equals("ADMIN")&&!user.id().equals(row.get("user_id")))throw new Problem(403,"FORBIDDEN","Bạn chỉ có thể xóa bình luận của mình.");db.update("UPDATE comments SET deleted=TRUE,body='' WHERE id=?",id);db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),user.id(),"COMMENT_REMOVED",id,"Xóa nội dung, giữ liên kết luồng phản hồi");}
}
