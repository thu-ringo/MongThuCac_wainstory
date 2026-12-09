package vn.chamtrang;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.*;
import com.sun.net.httpserver.HttpServer;
import com.fasterxml.jackson.databind.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import vn.chamtrang.reading.*;
import vn.chamtrang.catalog.*;
import vn.chamtrang.identity.*;
import vn.chamtrang.common.Problem;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:aiprovider;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.ai.enabled=true","app.ai.api-key=test-not-a-real-key","app.ai.model=contract-test-model","app.ai.embedding-model=contract-test-embedding","app.storage-path=./target/ai-covers"})
class AiProviderIntegrationTest {
 static final ObjectMapper json=new ObjectMapper();static final AtomicInteger embeddingsCalls=new AtomicInteger();static final AtomicReference<String> lastPrompt=new AtomicReference<>("");static final AtomicBoolean fail=new AtomicBoolean();static HttpServer server;
 static{try{server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);server.createContext("/v1/embeddings",exchange->{try{embeddingsCalls.incrementAndGet();var input=json.readTree(exchange.getRequestBody()).path("input");var data=new ArrayList<Map<String,Object>>();for(int i=0;i<input.size();i++){String text=input.get(i).asText();data.add(Map.of("index",i,"embedding",text.startsWith("tuổi thơ")||text.startsWith("Hai đứa trẻ.")?new double[]{1,0,0}:new double[]{0,1,0}));}byte[] body=json.writeValueAsBytes(Map.of("data",data));exchange.getResponseHeaders().set("Content-Type","application/json");exchange.sendResponseHeaders(200,body.length);exchange.getResponseBody().write(body);}finally{exchange.close();}});server.createContext("/v1/responses",exchange->{try{var body=json.readTree(exchange.getRequestBody());lastPrompt.set(body.toString());byte[] response=json.writeValueAsBytes(Map.of("output",List.of(Map.of("content",List.of(Map.of("type","output_text","text","Câu trả lời kiểm thử dựa trên nguồn [1]."))))));exchange.getResponseHeaders().set("Content-Type","application/json");exchange.sendResponseHeaders(fail.get()?503:200,response.length);exchange.getResponseBody().write(response);}finally{exchange.close();}});server.start();}catch(IOException e){throw new ExceptionInInitializerError(e);}}
 @DynamicPropertySource static void properties(DynamicPropertyRegistry p){p.add("app.ai.base-url",()->"http://127.0.0.1:"+server.getAddress().getPort()+"/v1");}
 @Autowired AiService ai;@Autowired SemanticSearchService semantic;@Autowired IdentityService users;@Autowired CatalogService catalog;
 @AfterAll static void stop(){server.stop(0);}
 @Test void semanticVectorsAreRankedAndCached(){var user=users.profile("reader@chamtrang.local");var result=semantic.search(user.id(),"tuổi thơ và những đứa trẻ","");assertThat(result.data().getFirst().story().slug()).isEqualTo("hai-dua-tre");assertThat(result.data().getFirst().score()).isEqualTo(1d);int requests=embeddingsCalls.get();semantic.search(user.id(),"tuổi thơ và những đứa trẻ","");assertThat(embeddingsCalls.get()).isEqualTo(requests);}
 @Test void responsesRequestContainsOnlyAuthorizedChapterAndReturnsSources(){var user=users.profile("reader@chamtrang.local");var story=catalog.story("thanh-pho-sau-trang-giay",user);UUID chapter=catalog.chapters(story,user).getFirst().id();var answer=ai.ask(user,new AiService.Input("Tóm tắt nội dung được cung cấp",chapter,true));assertThat(answer.sources()).isNotEmpty();assertThat(answer.answer()).contains("[1]");assertThat(lastPrompt.get()).contains("\"store\":false").doesNotContain("An xuống tàu trước một căn phòng").doesNotContain(user.email());}
 @Test void providerFailureReturnsExplicitError(){var user=users.profile("reader@chamtrang.local");fail.set(true);try{assertThatThrownBy(()->ai.ask(user,new AiService.Input("Tìm truyện về tuổi thơ",null,true))).isInstanceOfSatisfying(Problem.class,e->assertThat(e.code).isEqualTo("AI_PROVIDER_ERROR"));}finally{fail.set(false);}}
}
