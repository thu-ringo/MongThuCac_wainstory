package vn.chamtrang.catalog;
import java.util.*;
import java.text.Normalizer;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.*;
import vn.chamtrang.identity.IdentityService.Profile;
@Service
public class CatalogService {
 public record Story(UUID id,String slug,String title,String authorName,UUID ownerId,String synopsis,String genre,String coverUrl,String status,boolean monetized,String sourceUrl,String attribution,long chapterCount,boolean paid,String updatedAt){}
 public record Chapter(UUID id,UUID storyId,int sequence,String title,String status,String policy,int coinPrice,UUID revisionId,boolean unlocked,boolean accessible,int draftVersion,String reviewNote,UUID volumeId,String volumeTitle){}
 public record Content(Chapter chapter,UUID revisionId,List<ContentCodec.Block> blocks,String attribution,String storyTitle,String storySlug){}
 private final JdbcTemplate db;private final ContentCodec codec;
 public CatalogService(JdbcTemplate db,ContentCodec codec){this.db=db;this.codec=codec;}
 private static final String BASE="SELECT s.*, (SELECT COUNT(*) FROM chapters c WHERE c.story_id=s.id AND c.status='PUBLISHED') chapter_count, (SELECT COUNT(*) FROM chapters c WHERE c.story_id=s.id AND c.status='PUBLISHED' AND c.policy='COIN') paid_count FROM stories s ";
 private Story map(ResultSet r,int n)throws SQLException{return new Story(Sql.uuid(r,"id"),r.getString("slug"),r.getString("title"),r.getString("author_name"),Sql.uuid(r,"owner_id"),r.getString("synopsis"),r.getString("genre"),r.getString("cover_url"),r.getString("status"),r.getBoolean("monetized"),r.getString("source_url"),r.getString("attribution"),r.getLong("chapter_count"),r.getLong("paid_count")>0,Sql.time(r,"updated_at"));}
 public boolean validGenre(String genre){return genre!=null&&(vn.chamtrang.identity.ProfileService.GENRES.contains(genre)||db.queryForObject("SELECT COUNT(*) FROM catalog_taxonomy WHERE kind='GENRE' AND name=?",Long.class,genre)>0);}
 public List<Story> list(String query,String genre,int page,int size){
  if(page<0||page>10000||size<1||size>100||(query!=null&&query.length()>200))throw Problem.bad("Trang hoặc điều kiện tìm kiếm không hợp lệ.");
  String needle=fold(query==null?"":query).replace("!","!!").replace("%","!%").replace("_","!_");
  String filter="WHERE s.status='PUBLISHED'";var args=new ArrayList<Object>();
  if(!needle.isBlank()){filter+=" AND s.search_text LIKE ? ESCAPE '!'";args.add("%"+needle+"%");}
  if(genre!=null&&!genre.isBlank()&&!genre.equals("Tất cả")){filter+=" AND s.genre=?";args.add(genre);}
  args.add(size);args.add(page*size);
  return db.query(BASE+filter+" ORDER BY s.updated_at DESC,s.id DESC LIMIT ? OFFSET ?",this::map,args.toArray());
 }
 public Map<String,Object> discover(String query,String genre,String price,String length,String sort,int page){
  if(query.length()>200||genre.length()>80||page<0||page>10000||!Set.of("all","free","paid").contains(price)||!Set.of("all","short","long").contains(length)||!Set.of("updated","title","reads").contains(sort))throw Problem.bad("Bộ lọc không hợp lệ.");
  String filter=" WHERE s.status='PUBLISHED'";var args=new ArrayList<Object>();String needle=fold(query).replace("!","!!").replace("%","!%").replace("_","!_");
  if(!needle.isBlank()){filter+=" AND s.search_text LIKE ? ESCAPE '!'";args.add("%"+needle+"%");}
  if(!genre.isBlank()){filter+=" AND s.genre=?";args.add(genre);}
  String paid="EXISTS(SELECT 1 FROM chapters c WHERE c.story_id=s.id AND c.status='PUBLISHED' AND c.policy='COIN' AND c.sequence>3)";
  if(price.equals("paid"))filter+=" AND "+paid;else if(price.equals("free"))filter+=" AND NOT "+paid;
  if(!length.equals("all"))filter+=" AND (SELECT COUNT(*) FROM chapters c WHERE c.story_id=s.id AND c.status='PUBLISHED')"+(length.equals("short")?"<=10":">10");
  long total=db.queryForObject("SELECT COUNT(*) FROM stories s"+filter,Long.class,args.toArray());
  String order=sort.equals("title")?"s.title ASC":sort.equals("reads")?"(SELECT COUNT(*) FROM reading_events e WHERE e.story_id=s.id AND e.event_type='READ_START') DESC":"s.updated_at DESC";
  args.add(8);args.add(page*8);return Map.of("data",db.query(BASE+filter+" ORDER BY "+order+",s.id LIMIT ? OFFSET ?",this::map,args.toArray()),"total",total,"page",page);
 }
 public Story story(String id,Profile user){Story s=db.query(BASE+"WHERE CAST(s.id AS VARCHAR)=? OR s.slug=?",this::map,id,id).stream().findFirst().orElseThrow(Problem::missing);if(!s.status().equals("PUBLISHED")&&!privileged(s,user))throw Problem.missing();return s;}
 public List<Story> owned(UUID user){return db.query(BASE+"WHERE s.owner_id=? ORDER BY s.updated_at DESC",this::map,user);}
 public Map<UUID,Story> publicStories(List<UUID> ids){
  if(ids.isEmpty())return Map.of();if(ids.size()>100)throw Problem.bad("Quá nhiều tác phẩm trong một lần đọc.");
  String placeholders=String.join(",",Collections.nCopies(ids.size(),"?"));var result=new HashMap<UUID,Story>();
  for(var story:db.query(BASE+"WHERE s.status='PUBLISHED' AND s.id IN ("+placeholders+")",this::map,ids.toArray()))result.put(story.id(),story);
  return result;
 }
 public boolean privileged(Story s,Profile user){return user!=null&&(s.ownerId().equals(user.id())||user.role().equals("ADMIN"));}
 public List<Chapter> chapters(Story story,Profile user){UUID uid=user==null?null:user.id();boolean own=privileged(story,user);return db.query("SELECT c.*,(SELECT v.title FROM story_volumes v WHERE v.id=c.volume_id) volume_title,u.id unlock_id FROM chapters c LEFT JOIN chapter_unlocks u ON u.chapter_id=c.id AND u.refunded_at IS NULL AND u.user_id=? WHERE c.story_id=? ORDER BY c.sequence",(r,n)->{boolean unlocked=r.getObject("unlock_id")!=null;String policy=r.getString("policy");boolean accessible=own||(r.getString("status").equals("PUBLISHED")&&(r.getInt("sequence")<=3||(user!=null&&(!policy.equals("COIN")||unlocked))));return new Chapter(Sql.uuid(r,"id"),story.id(),r.getInt("sequence"),r.getString("title"),r.getString("status"),policy,r.getInt("coin_price"),Sql.uuid(r,"published_revision"),unlocked,accessible,own?r.getInt("draft_version"):0,own?r.getString("review_note"):null,Sql.uuid(r,"volume_id"),r.getString("volume_title"));},uid,story.id()).stream().filter(c->own||c.status().equals("PUBLISHED")).toList();}
 public Content content(UUID chapterId,Profile user){
  UUID sid=db.query("SELECT story_id FROM chapters WHERE id=?",(r,n)->Sql.uuid(r,"story_id"),chapterId).stream().findFirst().orElseThrow(Problem::missing);Story s=story(sid.toString(),user);
  Chapter c=chapters(s,user).stream().filter(x->x.id().equals(chapterId)).findFirst().orElseThrow(Problem::missing);
  if(!c.accessible())throw user==null?new Problem(401,"LOGIN_REQUIRED","Đăng nhập để đọc tiếp từ phần thứ tư."):new Problem(402,"CHAPTER_LOCKED","Mở khóa chương này với "+c.coinPrice()+" xu.");
  if(c.revisionId()==null)throw new Problem(409,"NOT_PUBLISHED","Chương này chưa có bản xuất bản. Bạn có thể xem và chỉnh sửa trong góc sáng tác.");
  return new Content(c,c.revisionId(),db.query("SELECT blocks_json FROM chapter_revisions WHERE id=?",(r,n)->codec.blocks(r.getString(1)),c.revisionId()).getFirst(),s.attribution(),s.title(),s.slug());
 }
 public Chapter chapter(UUID id,Profile user){UUID sid=db.query("SELECT story_id FROM chapters WHERE id=?",(r,n)->Sql.uuid(r,"story_id"),id).stream().findFirst().orElseThrow(Problem::missing);return chapters(story(sid.toString(),user),user).stream().filter(c->c.id().equals(id)).findFirst().orElseThrow(Problem::missing);}
 @Transactional public void save(UUID user,UUID story,boolean saved){story(story.toString(),null);db.update("DELETE FROM library_items WHERE user_id=? AND story_id=?",user,story);if(saved)db.update("INSERT INTO library_items(user_id,story_id) VALUES(?,?)",user,story);}
 public List<Story> library(UUID user){return db.query(BASE+"WHERE s.status='PUBLISHED' AND EXISTS(SELECT 1 FROM library_items l WHERE l.story_id=s.id AND l.user_id=?) ORDER BY s.updated_at DESC",this::map,user);}
 public boolean saved(UUID user,UUID story){return !db.queryForList("SELECT story_id FROM library_items WHERE user_id=? AND story_id=?",user,story).isEmpty();}
 public static String fold(String s){return Normalizer.normalize(s.toLowerCase(Locale.ROOT).replace('đ','d'),Normalizer.Form.NFD).replaceAll("\\p{M}","");}
}
