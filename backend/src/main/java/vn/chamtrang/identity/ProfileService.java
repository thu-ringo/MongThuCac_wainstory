package vn.chamtrang.identity;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.common.Problem;
import vn.chamtrang.catalog.CatalogService;
@Service
public class ProfileService {
 public static final Set<String> GENRES=Set.of("Văn học","Kỳ ảo","Lãng mạn","Ngôn tình","Cổ trang","Xuyên không","Đời sống","Phiêu lưu");
 public static final Set<String> PRESETS=Set.of("sage","ocean","peach","plum","amber","cloud");
 private final JdbcTemplate db;private final IdentityService users;
 public ProfileService(JdbcTemplate db,IdentityService users){this.db=db;this.users=users;}
 public record Settings(IdentityService.Profile user,String location,List<String> interests,int version,String handleChangeAvailableAt,boolean canChangeHandle,Map<String,String> details){}
 public record Input(String displayName,String handle,String bio,String location,List<String> interests,UUID avatarId,String avatarPreset,int version,Map<String,String> details){
 public Input(String displayName,String handle,String bio,String location,List<String> interests,UUID avatarId,String avatarPreset,int version){this(displayName,handle,bio,location,interests,avatarId,avatarPreset,version,null);}
 }
 private Map<String,String> details(UUID id){
  try{return new com.fasterxml.jackson.databind.ObjectMapper().readValue(db.queryForObject("SELECT profile_details FROM app_users WHERE id=?",String.class,id),new com.fasterxml.jackson.core.type.TypeReference<Map<String,String>>(){});}catch(Exception e){throw new IllegalStateException(e);}
 }
 public Settings get(String email){var user=users.profile(email);var row=db.queryForMap("SELECT * FROM app_users WHERE id=?",user.id());var changed=db.query("SELECT handle_changed_at FROM app_users WHERE id=?",(r,n)->r.getObject(1,OffsetDateTime.class),user.id()).getFirst();Instant next=changed==null?null:changed.toInstant().plus(Duration.ofDays(7));return new Settings(user,(String)row.get("location"),db.queryForList("SELECT genre FROM user_interests WHERE user_id=? ORDER BY genre",String.class,user.id()),((Number)row.get("profile_version")).intValue(),next==null?null:next.toString(),next==null||!Instant.now().isBefore(next),details(user.id()));}
 @Transactional public Settings update(String email,Input input){
  var user=users.profile(email);var row=db.queryForMap("SELECT * FROM app_users WHERE id=? FOR UPDATE",user.id());
  if(((Number)row.get("profile_version")).intValue()!=input.version())throw new Problem(412,"PROFILE_CONFLICT","Hồ sơ vừa thay đổi ở cửa sổ khác. Hãy tải lại trước khi lưu.");
  String name=input.displayName()==null?"":input.displayName().strip(),handle=input.handle()==null?"":input.handle().strip().toLowerCase(Locale.ROOT),bio=input.bio()==null?"":input.bio().strip(),location=input.location()==null?"":input.location().strip();
  if(name.length()<2||name.length()>120||bio.length()>2000||location.length()>80)throw Problem.bad("Kiểm tra tên (2–120), giới thiệu (tối đa 2.000) và nơi ở (tối đa 80 ký tự).");
  if(!handle.matches("[a-z][a-z0-9_]{2,23}"))throw Problem.bad("ID từ 3–24 ký tự, bắt đầu bằng chữ, chỉ gồm a–z, số và dấu gạch dưới.");
  boolean changing=!handle.equals(user.handle());var settings=get(email);
  if(changing){
   if(handle.startsWith("u_")||Set.of("admin","administrator","system","root","chamtrang","support").contains(handle))throw Problem.bad("ID này được dành riêng. Hãy chọn tên khác.");
   if(!settings.canChangeHandle())throw new Problem(429,"HANDLE_COOLDOWN","Bạn có thể đổi ID tiếp vào "+settings.handleChangeAvailableAt()+". Các thông tin khác vẫn có thể chỉnh sửa.");
   if(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE user_handle=? AND id<>?",Integer.class,handle,user.id())>0)throw new Problem(409,"HANDLE_EXISTS","ID này đã có người sử dụng.");
  }
  List<String> interests=input.interests()==null?List.of():input.interests().stream().distinct().toList();if(interests.size()>5||!GENRES.containsAll(interests))throw Problem.bad("Thể loại yêu thích không hợp lệ.");
  String avatar=user.avatarUrl();if(input.avatarId()!=null)avatar=db.query("SELECT file_name FROM avatar_assets WHERE id=? AND owner_id=?",(r,n)->"/media/avatars/"+r.getString(1),input.avatarId(),user.id()).stream().findFirst().orElseThrow(()->Problem.bad("Ảnh đại diện không thuộc tài khoản này."));else if(input.avatarPreset()!=null){if(!PRESETS.contains(input.avatarPreset()))throw Problem.bad("Avatar không hợp lệ.");avatar="/avatars/"+input.avatarPreset()+".svg";}
  db.update("UPDATE app_users SET display_name=?,user_handle=?,author_bio=?,location=?,avatar_url=?,profile_version=profile_version+1 WHERE id=?",name,handle,bio,location,avatar,user.id());
  if(changing)db.update("UPDATE app_users SET handle_changed_at=? WHERE id=?",Timestamp.from(Instant.now()),user.id());
  db.update("DELETE FROM user_interests WHERE user_id=?",user.id());for(String genre:interests)db.update("INSERT INTO user_interests(user_id,genre) VALUES(?,?)",user.id(),genre);
  if(!name.equals(user.displayName())){for(var story:db.queryForList("SELECT id,title FROM stories WHERE owner_id=?",user.id()))db.update("UPDATE stories SET author_name=?,search_text=? WHERE id=?",name,CatalogService.fold(story.get("title")+" "+name),story.get("id"));}
  if(input.details()!=null){
   var d=input.details();
   if(!Set.of("phone","birthday","gender","authorBio","website","facebook","coverPreset").containsAll(d.keySet())||d.values().stream().anyMatch(v->v==null||v.length()>2000))throw Problem.bad("Thông tin bổ sung không hợp lệ.");
   for(String link:List.of("website","facebook")){String value=d.getOrDefault(link,"");if(!value.isBlank()&&(!value.startsWith("https://")||value.length()>500))throw Problem.bad("Liên kết cần bắt đầu bằng https:// và tối đa 500 ký tự.");}
   if(d.containsKey("coverPreset")&&!Set.of("moon","pavilion","library").contains(d.get("coverPreset")))throw Problem.bad("Ảnh bìa không hợp lệ.");
   String date=d.getOrDefault("birthday","");if(!date.isBlank()){try{if(LocalDate.parse(date).isAfter(LocalDate.now()))throw new IllegalArgumentException();}catch(Exception e){throw Problem.bad("Ngày sinh không hợp lệ.");}}
   try{db.update("UPDATE app_users SET profile_details=? WHERE id=?",new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(d),user.id());}catch(com.fasterxml.jackson.core.JsonProcessingException e){throw new IllegalStateException(e);}
  }
  return get(email);
 }
}
