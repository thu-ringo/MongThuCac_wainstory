package vn.chamtrang.common;
import java.nio.charset.StandardCharsets;
import java.util.*;
import com.fasterxml.jackson.databind.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.chamtrang.catalog.ContentCodec;
@Component
public class DemoSeeder implements ApplicationRunner {
 private final JdbcTemplate db;private final ObjectMapper json;private final ContentCodec codec;private final PasswordEncoder passwords;private final boolean demo;private final String password;
 public DemoSeeder(JdbcTemplate db,ObjectMapper json,ContentCodec codec,PasswordEncoder passwords,@Value("${app.demo}")boolean demo,@Value("${app.demo-password}")String password){this.db=db;this.json=json;this.codec=codec;this.passwords=passwords;this.demo=demo;this.password=password;}
 public static UUID id(String text){return UUID.nameUUIDFromBytes(text.getBytes(StandardCharsets.UTF_8));}
 @Override @Transactional public void run(ApplicationArguments args)throws Exception{
  if(!demo||db.queryForObject("SELECT COUNT(*) FROM app_users",Long.class)>0)return;
  UUID admin=user("admin@chamtrang.local","Quản trị Wain Story","ADMIN"),reader=user("reader@chamtrang.local","An Nhiên","USER"),author=user("author@chamtrang.local","Minh An","USER");
  var stories=json.readTree(new ClassPathResource("seed/stories.json").getInputStream());var sections=json.readTree(new ClassPathResource("seed/demo_sections.json").getInputStream());
  for(JsonNode s:stories){String slug=s.get("id").asText();UUID sid=id(slug);db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status,source_url,attribution) VALUES(?,?,?,?,?,?,?,?, 'PUBLISHED',?,?)",sid,slug,admin,s.get("title").asText(),s.get("author").asText(),s.get("synopsis").asText(),"Văn học","/covers/reference/"+slug+".jpg",s.get("source_url").asText(),s.get("attribution").asText()+" Các phần đọc được chia cho bản demo, không phải chương nguyên bản. CC BY-SA 4.0 với đóng góp áp dụng.");
   for(JsonNode section:sections)if(section.get("story_id").asText().equals(slug))seedChapter(sid,section.get("sequence").asInt(),section.get("title").asText(),section.get("content_html").asText(),0);
  }
  UUID sid=id("thanh-pho-sau-trang-giay");db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status,monetized,attribution) VALUES(?,?,?,?,?,?,?,?, 'PUBLISHED',TRUE,?)",sid,"thanh-pho-sau-trang-giay",author,"Thành phố sau trang giấy","Minh An","Một cô gái nhận được chiếc chìa khóa dẫn vào thư viện chỉ xuất hiện khi thành phố ngủ. Sáu chương mẫu được soạn riêng để thử luồng đọc và mở khóa bằng xu.","Kỳ ảo","/covers/thanh-pho-sau-trang-giay.svg","Nội dung ngắn được soạn riêng cho bản demo Wain Story. Không phải tác phẩm xuất bản thương mại.");
  String[][] text={
   {"Chiếc chìa khóa màu mực","Tiệm sách cuối hẻm đóng cửa lúc sáu giờ, nhưng hôm ấy An vẫn thấy ánh đèn sau ô kính. Trên bậc cửa là một phong bì ghi đúng tên cô, nét mực còn thơm như một trang vừa in.","Bên trong không có thư. Chỉ có chiếc chìa khóa bằng đồng nhỏ bằng ngón tay, và một câu nhắn: Hãy mang theo câu chuyện em chưa kể cho ai.","An nhìn xuống con hẻm vừa đi qua. Những mái nhà quen đã lùi xa, nhường chỗ cho một con đường rải đầy những dấu chấm câu bằng bạc. Cô bỏ chìa khóa vào túi rồi bước tiếp."},
   {"Người giữ những trang trắng","Cuối con đường là một thư viện không có biển tên. Người ngồi sau quầy không hỏi thẻ bạn đọc, chỉ đặt trước mặt An một cuốn sách chưa có chữ.","Mỗi người đến đây để tìm một điều khác nhau, ông nói. Có người muốn nhớ, có người muốn quên. Nhưng không ai được sửa câu chuyện của người khác.","An mở trang đầu. Giữa màu giấy dịu nhẹ xuất hiện hình ngôi nhà thời thơ ấu, nơi cô đã để lại một lời hứa chưa thực hiện. Cô chạm tay lên trang giấy và nghe tiếng cổng nhà khẽ mở."},
   {"Chuyến tàu ở mép trang","Sân ga nằm ngay sau một dấu gạch ngang. Chiếc đồng hồ trên mái chỉ có một kim, luôn hướng về phía có người đang chờ. An tìm thấy tấm vé cũ trong túi áo dù cô chưa từng mua nó.","Con tàu chạy qua những ngôi làng được viết bằng mực xanh. Mỗi ô cửa sổ hiện một mùa hè khác nhau. Cô nhận ra tiếng cười của bà trong tiếng bánh sắt, rồi nhận ra mình đã nhớ tiếng ấy biết bao.","Khi tàu dừng, người soát vé trao lại chiếc chìa khóa. Phần đường còn lại em phải tự chọn, ông nói. Không có câu chuyện nào chỉ cần người khác đọc hộ."},
   {"Căn phòng của những điều bỏ lỡ","An xuống tàu trước một căn phòng đầy những chiếc hộp nhỏ. Trên mỗi hộp ghi một ngày mà ai đó đã im lặng thay vì nói lời cần nói. Cô tìm thấy ngày cuối cùng được gặp người bạn cũ.","Trong hộp không phải ký ức hoàn hảo, mà là một buổi chiều bình thường. Hai người ngồi cạnh nhau, cùng nhìn cơn mưa. Lần này An hiểu sự im lặng ấy không có nghĩa là không quan tâm.","Cô không mang chiếc hộp đi. Cô viết một tấm bưu thiếp, ghi địa chỉ vẫn còn nhớ, rồi đặt nó vào khe cửa. Có những điều muộn vẫn xứng đáng được bắt đầu."},
   {"Thư viện khi trời sắp sáng","Những cuốn sách bắt đầu khép lại khi bình minh đến gần. Người thủ thư bảo An rằng nơi này không giữ chân ai. Một thư viện chỉ có ý nghĩa khi người đọc mang điều gì đó trở về đời sống.","An hỏi liệu cô có thể quay lại. Ông chỉ vào cuốn sổ trống trong tay cô: Khi em còn viết, cửa vẫn còn. Nhưng nhớ chừa khoảng trắng cho người khác được tự kể chuyện của mình.","Cô đặt chìa khóa lên bàn. Lần đầu tiên trong đêm, cô không thấy cần giữ mọi cánh cửa cho riêng mình. Ngoài ô kính, một vệt nắng đang lần theo mép của trang cuối."},
   {"Trang mới ở con hẻm cũ","An trở lại con hẻm khi quán cà phê đầu ngõ vừa mở. Tiệm sách vẫn đóng cửa, phong bì đã biến mất. Trong túi cô là tấm bưu thiếp có dấu đã gửi và cuốn sổ với trang đầu tiên được viết.","Buổi sáng hôm ấy không có phép màu nào khác. Cô gọi cho người bạn cũ, mua một ổ bánh mì, rồi ngồi xuống chiếc bàn cạnh cửa sổ. Thành phố vẫn ồn ào, nhưng cô nghe được những câu chuyện nhỏ trong tiếng ồn ấy.","Ở dòng cuối, An viết rằng một thế giới mới đôi khi bắt đầu bằng việc nhìn kỹ thế giới mình đang sống. Rồi cô lật sang trang tiếp theo. Trang giấy trắng không còn làm cô sợ nữa."}
  };
  for(int i=0;i<text.length;i++){StringBuilder body=new StringBuilder();for(int j=1;j<text[i].length;j++)body.append("<p>").append(text[i][j]).append("</p>");seedChapter(sid,i+1,text[i][0],body.toString(),i<3?0:(i==4?2:1));}
  db.update("INSERT INTO library_items(user_id,story_id) VALUES(?,?)",reader,id("hai-dua-tre"));
 }
 private UUID user(String email,String name,String role){UUID id=id(email);db.update("INSERT INTO app_users(id,email,password_hash,display_name,role) VALUES(?,?,?,?,?)",id,email,passwords.encode(password),name,role);db.update("INSERT INTO wallets(user_id,balance) VALUES(?,0)",id);return id;}
 private void seedChapter(UUID story,int sequence,String title,String body,int price){UUID cid=id(story+":"+sequence),rev=id(cid+":initial");var e=codec.encode(cid,body);db.update("INSERT INTO chapters(id,story_id,sequence,title,status,policy,coin_price,published_revision,draft_html,draft_version) VALUES(?,?,?,?, 'PUBLISHED',?,?,?,?,1)",cid,story,sequence,title,sequence<=3?"PUBLIC_PREVIEW":price>0?"COIN":"MEMBER_FREE",price,null,e.html());db.update("INSERT INTO chapter_revisions(id,chapter_id,html_body,blocks_json,char_count,checksum) VALUES(?,?,?,?,?,?)",rev,cid,e.html(),codec.stringify(e.blocks()),e.characters(),e.checksum());db.update("UPDATE chapters SET published_revision=? WHERE id=?",rev,cid);}
}
