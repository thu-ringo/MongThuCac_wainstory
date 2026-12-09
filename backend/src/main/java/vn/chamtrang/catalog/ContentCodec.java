package vn.chamtrang.catalog;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.jsoup.Jsoup;
import org.jsoup.safety.Safelist;
import org.springframework.stereotype.Component;
import vn.chamtrang.common.Problem;
@Component
public class ContentCodec {
 public record Block(String id,String type,String text){}
 public record Encoded(String html,List<Block> blocks,int characters,String checksum){}
 private final ObjectMapper json;
 public ContentCodec(ObjectMapper json){this.json=json;}
 public Encoded encode(UUID chapter,String html){
  if(html==null||html.length()>1_000_000)throw Problem.bad("Nội dung chương quá lớn.");
  var safe=Safelist.none().addTags("p","br","strong","em","s","h2","h3","blockquote","ul","ol","li","hr");
  String clean=Jsoup.clean(html,"",safe,new org.jsoup.nodes.Document.OutputSettings().prettyPrint(false));
  var body=Jsoup.parseBodyFragment(clean).body();List<Block> blocks=new ArrayList<>();Map<String,Integer> repeats=new HashMap<>();
  var elements=body.select("p,h2,h3,blockquote,li");
  for(var el:elements){if(!el.select("p,h2,h3,li").isEmpty()&&!List.of("p","h2","h3","li").contains(el.tagName()))continue;String text=Normalizer.normalize(el.wholeText().strip(),Normalizer.Form.NFC);if(text.isBlank())continue;String key=chapter+"|"+text;int repeat=repeats.merge(key,1,Integer::sum);String id=UUID.nameUUIDFromBytes((key+"|"+repeat).getBytes(StandardCharsets.UTF_8)).toString();blocks.add(new Block(id,el.tagName(),text));}
  if(blocks.isEmpty()&&!body.text().isBlank())blocks.add(new Block(UUID.randomUUID().toString(),"p",body.text()));
  int count=blocks.stream().mapToInt(b->b.text().codePointCount(0,b.text().length())).sum();if(count>100_000)throw Problem.bad("Mỗi chương tối đa 100.000 ký tự. Bạn có thể tách thành nhiều chương.");
  return new Encoded(clean,blocks,count,hash(clean));
 }
 public String stringify(Object value){try{return json.writeValueAsString(value);}catch(Exception e){throw new IllegalStateException(e);}}
 public List<Block> blocks(String value){try{return json.readValue(value,new TypeReference<List<Block>>(){});}catch(Exception e){throw new IllegalStateException(e);}}
 public static String hash(String s){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
}
