package vn.chamtrang.reading;

import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.CatalogService;
import vn.chamtrang.identity.IdentityService.Profile;
import vn.chamtrang.common.Problem;

@Service
public class TrackingService {
 private final JdbcTemplate db;private final CatalogService catalog;
 public TrackingService(JdbcTemplate db,CatalogService catalog){this.db=db;this.catalog=catalog;}
 public record Event(UUID id,UUID sessionId,UUID storyId,UUID chapterId,String type,int activeSeconds,int progressPercent,boolean consent){}
 @Transactional public void accept(Event e,Profile user){
  if(!e.consent())throw Problem.bad("Chỉ ghi nhận thống kê khi người dùng đồng ý.");
  if(e.id()==null||e.sessionId()==null||e.storyId()==null||!Set.of("STORY_VIEW","READ_START","READ_TICK","CHAPTER_COMPLETE","COVER_OPEN").contains(e.type()))throw Problem.bad("Sự kiện không hợp lệ.");
  if(e.activeSeconds()<0||e.activeSeconds()>30||e.progressPercent()<0||e.progressPercent()>100)throw Problem.bad("Số liệu không hợp lệ.");
  catalog.story(e.storyId().toString(),user);
  if(e.chapterId()!=null){var c=catalog.chapter(e.chapterId(),user);if(!c.storyId().equals(e.storyId())||!c.accessible())throw new Problem(403,"TRACKING_FORBIDDEN","Không thể ghi nhận đọc chương chưa được cấp quyền.");}
  if(e.type().startsWith("READ_")||e.type().equals("CHAPTER_COMPLETE")){if(e.chapterId()==null)throw Problem.bad("Cần có chương đang đọc.");}
  // Sequential retries reuse the UUID. The primary key rejects concurrent duplicates.
  if(db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE id=?",Integer.class,e.id())>0)return;
  Integer recent=db.queryForObject("SELECT COUNT(*) FROM reading_events WHERE session_id=? AND created_at>?",Integer.class,e.sessionId(),Timestamp.from(Instant.now().minusSeconds(60)));
  if(recent>=20)throw new Problem(429,"TRACKING_RATE_LIMIT","Đã ghi nhận đủ sự kiện trong khoảng thời gian này.");
  db.update("INSERT INTO reading_events(id,session_id,user_id,story_id,chapter_id,event_type,active_seconds,progress_percent) VALUES(?,?,?,?,?,?,?,?)",e.id(),e.sessionId(),user==null?null:user.id(),e.storyId(),e.chapterId(),e.type(),e.type().equals("READ_TICK")?e.activeSeconds():0,e.progressPercent());
 }
 public Map<String,Object> analytics(Profile user){
  if(!user.role().equals("ADMIN"))throw new Problem(403,"ADMIN_REQUIRED","Thống kê chỉ dành cho quản trị viên.");
  boolean admin=user.role().equals("ADMIN");String scope=admin?"":" AND s.owner_id=?";Object[] args=admin?new Object[]{}:new Object[]{user.id()};
  var stories=db.queryForList("SELECT s.id,s.title,COUNT(e.id) events,COUNT(DISTINCT e.session_id) sessions,COALESCE(SUM(CASE WHEN e.event_type='STORY_VIEW' THEN 1 ELSE 0 END),0) views,COALESCE(SUM(CASE WHEN e.event_type='READ_START' THEN 1 ELSE 0 END),0) starts,COALESCE(SUM(CASE WHEN e.event_type='CHAPTER_COMPLETE' THEN 1 ELSE 0 END),0) completions,COALESCE(SUM(e.active_seconds),0) active_seconds FROM stories s LEFT JOIN reading_events e ON e.story_id=s.id AND e.created_at>=CURRENT_TIMESTAMP-INTERVAL '30' DAY WHERE 1=1"+scope+" GROUP BY s.id,s.title ORDER BY active_seconds DESC",args);
  var unlocks=db.queryForList("SELECT s.id,s.title,COUNT(u.id) unlocks,COALESCE(SUM(u.price_paid),0) coins FROM stories s LEFT JOIN chapters c ON c.story_id=s.id LEFT JOIN chapter_unlocks u ON u.chapter_id=c.id AND u.created_at>=CURRENT_TIMESTAMP-INTERVAL '30' DAY WHERE 1=1"+scope+" GROUP BY s.id,s.title ORDER BY coins DESC",args);
  return Map.of("days",30,"stories",stories,"unlocks",unlocks,"notice","Thời gian là hoạt động được trình duyệt ghi nhận khi người dùng đồng ý; xu và lượt mở khóa lấy từ giao dịch server.");
 }
 @Transactional public void erase(UUID user){db.update("DELETE FROM reading_events WHERE user_id=?",user);}
 public List<CatalogService.Story> recommended(Profile user){
  var all=catalog.list("","",0,100);if(user==null)return all.stream().limit(6).toList();
  var genres=db.queryForList("SELECT s.genre,COALESCE(SUM(e.active_seconds),0)+COUNT(e.id)*5 weight FROM reading_events e JOIN stories s ON s.id=e.story_id WHERE e.user_id=? GROUP BY s.genre",user.id());
  Map<String,Double> weights=new HashMap<>();for(var g:genres)weights.put((String)g.get("genre"),((Number)g.get("weight")).doubleValue());
  for(String genre:db.queryForList("SELECT genre FROM user_interests WHERE user_id=?",String.class,user.id()))weights.merge(genre,1000d,Double::sum);
  return all.stream().sorted(Comparator.comparingDouble((CatalogService.Story s)->weights.getOrDefault(s.genre(),0d)).reversed()).limit(6).toList();
 }
}
