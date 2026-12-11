package vn.chamtrang.reading;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
@Service public class UserNotifications {
 private final JdbcTemplate db;public UserNotifications(JdbcTemplate db){this.db=db;}
 /** Called within the originating business transaction. No email or external delivery here. */
 public void push(UUID user,String event,String category,String title,String body,String href){
  if(user==null)return;if(event.length()>200||title.length()>180||body.length()>2000||href.length()>300||!href.startsWith("/")||href.startsWith("//"))throw new IllegalArgumentException("Invalid internal notification");
  db.update("INSERT INTO user_notifications(id,user_id,event_key,category,title,body,href) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM user_notifications WHERE user_id=? AND event_key=?)",UUID.randomUUID(),user,event,category,title,body,href,user,event);
 }
}
