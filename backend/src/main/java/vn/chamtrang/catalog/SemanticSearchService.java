package vn.chamtrang.catalog;

import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.sql.Timestamp;
import java.util.*;
import com.fasterxml.jackson.databind.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import vn.chamtrang.common.Problem;

@Service
public class SemanticSearchService {
 private final CatalogService catalog;private final JdbcTemplate db;private final ObjectMapper json;
 private final String base,key,model;private final boolean enabled;
 private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();
 public SemanticSearchService(CatalogService catalog,JdbcTemplate db,ObjectMapper json,@Value("${app.ai.base-url}")String base,@Value("${app.ai.api-key}")String key,@Value("${app.ai.embedding-model}")String model,@Value("${app.ai.enabled}")boolean enabled){this.catalog=catalog;this.db=db;this.json=json;this.base=base;this.key=key;this.model=model;this.enabled=enabled;}
 public record Hit(CatalogService.Story story,double score){}
 public record Result(List<Hit> data,String method,String model,int indexedStories){}
 public synchronized Result search(UUID user,String query,String genre){
  if(query==null||query.strip().length()<3||query.length()>500)throw Problem.bad("Mô tả tìm kiếm từ 3 đến 500 ký tự.");
  if(!enabled||key.isBlank()||model.isBlank())throw new Problem(503,"AI_NOT_CONFIGURED","Tìm kiếm ngữ nghĩa đang chờ cấu hình OpenAI. Bạn vẫn có thể tìm theo từ khóa.");
  if(db.queryForObject("SELECT COUNT(*) FROM ai_requests WHERE user_id=? AND created_at>?",Integer.class,user,Timestamp.from(Instant.now().minusSeconds(3600)))>=30)throw new Problem(429,"AI_RATE_LIMIT","Bạn đã dùng hết lượt AI trong giờ này.");
  db.update("INSERT INTO ai_requests(id,user_id,feature) VALUES(?,?,'SEMANTIC_SEARCH')",UUID.randomUUID(),user);
  // Bounded local index for thesis data. Replace cosine scan with pgvector ANN for a large corpus.
  var stories=catalog.list("","",0,100);List<String> inputs=new ArrayList<>();List<CatalogService.Story> missing=new ArrayList<>();Map<UUID,double[]> vectors=new HashMap<>();
  for(var s:stories){String input=s.title()+". "+s.authorName()+". "+s.genre()+". "+s.synopsis();String hash=hash(input);var rows=db.queryForList("SELECT content_hash,vector_json FROM story_embeddings WHERE story_id=? AND model=?",s.id(),model);if(!rows.isEmpty()&&hash.equals(rows.getFirst().get("content_hash")))vectors.put(s.id(),decode((String)rows.getFirst().get("vector_json")));else{missing.add(s);inputs.add(input);}}
  String q=query.strip();String qHash=hash(q);var cached=db.queryForList("SELECT vector_json FROM search_embeddings WHERE query_hash=? AND model=? AND created_at>?",qHash,model,Timestamp.from(Instant.now().minusSeconds(86400)));double[] queryVector=cached.isEmpty()?null:decode((String)cached.getFirst().get("vector_json"));if(queryVector==null)inputs.add(q);
  if(!inputs.isEmpty()){
   var result=embed(inputs);for(int i=0;i<missing.size();i++){var s=missing.get(i);double[] v=result.get(i);vectors.put(s.id(),v);db.update("DELETE FROM story_embeddings WHERE story_id=? AND model=?",s.id(),model);db.update("INSERT INTO story_embeddings(story_id,model,content_hash,vector_json) VALUES(?,?,?,?)",s.id(),model,hash(inputs.get(i)),encode(v));}
   if(queryVector==null){queryVector=result.getLast();db.update("DELETE FROM search_embeddings WHERE query_hash=? AND model=?",qHash,model);db.update("INSERT INTO search_embeddings(query_hash,model,vector_json) VALUES(?,?,?)",qHash,model,encode(queryVector));}
  }
  final double[] needle=queryVector;
  var hits=stories.stream().filter(s->genre==null||genre.isBlank()||genre.equals("Tất cả")||s.genre().equals(genre)).map(s->new Hit(s,cosine(needle,vectors.get(s.id())))).sorted(Comparator.comparingDouble(Hit::score).reversed()).limit(12).toList();
  return new Result(hits,"openai-embeddings-cosine",model,stories.size());
 }
 private List<double[]> embed(List<String> inputs){
  try{URI endpoint=URI.create(base.replaceAll("/+$","")+"/embeddings");if(!endpoint.getScheme().equals("https")&&!Set.of("127.0.0.1","localhost").contains(endpoint.getHost()))throw new IllegalStateException();
   var request=HttpRequest.newBuilder(endpoint).timeout(Duration.ofSeconds(35)).header("Authorization","Bearer "+key).header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("model",model,"input",inputs,"encoding_format","float")))).build();
   var response=http.send(request,HttpResponse.BodyHandlers.ofString());if(response.statusCode()!=200)throw new Problem(502,"EMBEDDING_PROVIDER_ERROR","Chưa kết nối được tìm kiếm ngữ nghĩa. Hãy thử lại hoặc chuyển sang từ khóa.");
   var data=json.readTree(response.body()).path("data");if(!data.isArray()||data.size()!=inputs.size())throw new IllegalStateException();var vectors=new ArrayList<double[]>(Collections.nCopies(inputs.size(),null));for(var item:data){int index=item.path("index").asInt(-1);if(index<0||index>=inputs.size())throw new IllegalStateException();vectors.set(index,json.treeToValue(item.path("embedding"),double[].class));}if(vectors.stream().anyMatch(Objects::isNull))throw new IllegalStateException();return vectors;
  }catch(Problem p){throw p;}catch(InterruptedException e){Thread.currentThread().interrupt();throw new Problem(503,"AI_INTERRUPTED","Yêu cầu đã bị gián đoạn.");}catch(Exception e){throw new Problem(502,"EMBEDDING_UNAVAILABLE","Chưa tải được kết quả ngữ nghĩa. Bạn có thể tìm theo từ khóa.");}
 }
 public static double cosine(double[] a,double[] b){if(a==null||b==null||a.length!=b.length||a.length==0)return 0;double dot=0,aa=0,bb=0;for(int i=0;i<a.length;i++){if(!Double.isFinite(a[i])||!Double.isFinite(b[i]))return 0;dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return aa==0||bb==0?0:dot/Math.sqrt(aa*bb);}
 private String hash(String text){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 private String encode(double[] vector){try{return json.writeValueAsString(vector);}catch(Exception e){throw new IllegalStateException(e);}}
 private double[] decode(String vector){try{return json.readValue(vector,double[].class);}catch(Exception e){throw new IllegalStateException(e);}}
}
