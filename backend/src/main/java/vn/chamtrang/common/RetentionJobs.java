package vn.chamtrang.common;
import java.time.*;
import java.sql.Timestamp;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
@Configuration @EnableScheduling
public class RetentionJobs {
 private final JdbcTemplate db;
 public RetentionJobs(JdbcTemplate db){this.db=db;}
 @Scheduled(initialDelay=60000,fixedDelay=3600000) public void clean(){
  db.update("DELETE FROM login_limits WHERE window_start<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM reading_events WHERE created_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(90))));
  db.update("DELETE FROM registration_challenges WHERE expires_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM ai_requests WHERE created_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM search_embeddings WHERE created_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM password_resets WHERE expires_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM transaction_authorizations WHERE expires_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(1))));
  db.update("DELETE FROM account_sessions WHERE expires_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(30))));
  db.update("DELETE FROM mail_outbox WHERE status='SENT' AND sent_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(7))));
  db.update("DELETE FROM mail_outbox WHERE status='FAILED' AND created_at<?",Timestamp.from(Instant.now().minus(Duration.ofDays(30))));
 }
}
