// Disposable H2 fixture only. Refuses an existing database; never accepts a live JDBC URL.
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.*;
import java.io.*;
import org.h2.tools.RunScript;

class SeedLoadFixture {
 public static void main(String[] args)throws Exception {
  Path root=Path.of("").toAbsolutePath().normalize(),dir=root.resolve(".cache/capacity");
  if(!Files.isDirectory(root.resolve("backend/src/main/resources/db/migration")))throw new IllegalStateException("Run from repository root");
  Files.createDirectories(dir);Path file=dir.resolve("fixture");
  if(Files.exists(Path.of(file+".mv.db")))throw new IllegalStateException("Fixture exists; preserve it or choose a fresh checkout");
  String url="jdbc:h2:file:"+file.toString().replace('\\','/')+";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH";
  try(Connection db=DriverManager.getConnection(url,"sa","")){
   var migrations=Files.list(root.resolve("backend/src/main/resources/db/migration")).filter(p->p.toString().endsWith(".sql")).sorted(Comparator.comparingInt(p->Integer.parseInt(p.getFileName().toString().split("__")[0].substring(1)))).toList();
   for(var p:migrations)try(var reader=Files.newBufferedReader(p,StandardCharsets.UTF_8)){RunScript.execute(db,reader);}
   db.setAutoCommit(false);UUID author=UUID.randomUUID();
   try(var q=db.prepareStatement("INSERT INTO app_users(id,email,password_hash,display_name) VALUES(?,?,'not-a-login-hash','Tác giả kiểm thử tải')")){q.setObject(1,author);q.setString(2,author+"@example.invalid");q.executeUpdate();}
   String text="Đây là nội dung tiếng Việt tổng hợp chỉ dùng kiểm thử tải, không phải truyện thương mại. ".repeat(150);
   String blocks="[{\"id\":\"load-block\",\"type\":\"p\",\"text\":\""+text+"\"}]";
   try(var story=db.prepareStatement("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status,search_text) VALUES(?,?,?,?,?,'Nội dung tổng hợp cho kiểm thử tải','Văn học','/covers/gio-lanh-dau-mua.svg','PUBLISHED',?)");var chapter=db.prepareStatement("INSERT INTO chapters(id,story_id,sequence,title,status,policy,draft_html) VALUES(?,?,?,?,'PUBLISHED','PUBLIC_FREE','')");var revision=db.prepareStatement("INSERT INTO chapter_revisions(id,chapter_id,html_body,blocks_json,char_count,checksum) VALUES(?,?,?,?,?,?)");var publish=db.prepareStatement("UPDATE chapters SET published_revision=? WHERE id=?")){
    for(int s=0;s<1000;s++){
     UUID sid=UUID.randomUUID();story.setObject(1,sid);story.setString(2,"load-story-"+s);story.setObject(3,author);story.setString(4,"Truyện kiểm thử "+s);story.setString(5,"Thạch Lam (fixture)");story.setString(6,"truyen kiem thu thach lam "+s);story.executeUpdate();
     for(int c=1;c<=20;c++){UUID cid=UUID.randomUUID();chapter.setObject(1,cid);chapter.setObject(2,sid);chapter.setInt(3,c);chapter.setString(4,"Chương "+c);chapter.executeUpdate();
      UUID rid=UUID.randomUUID();revision.setObject(1,rid);revision.setObject(2,cid);revision.setString(3,"<p>"+text+"</p>");revision.setString(4,blocks);revision.setInt(5,text.length());revision.setString(6,"0".repeat(64));revision.executeUpdate();publish.setObject(1,rid);publish.setObject(2,cid);publish.executeUpdate();
     }
     if(s%100==0)db.commit();
    }
   }db.commit();
   System.out.println("Fixture: 1,000 stories, 20,000 published chapters, ~"+text.length()+" characters/chapter; H2 only.");
  }
 }
}
