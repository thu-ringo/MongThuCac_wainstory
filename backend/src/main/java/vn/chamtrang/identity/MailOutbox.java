package vn.chamtrang.identity;
import java.util.*;
import java.time.*;
import java.sql.Timestamp;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service public class MailOutbox {
 private final JdbcTemplate db;private final SecurityTokens tokens;private final JavaMailSender sender;private final TransactionTemplate transactions;private final String from;private final boolean enabled;
 public MailOutbox(JdbcTemplate db,SecurityTokens tokens,JavaMailSender sender,PlatformTransactionManager manager,@Value("${app.mail-from}")String from,@Value("${app.mail-outbox-enabled:true}")boolean enabled){this.db=db;this.tokens=tokens;this.sender=sender;this.transactions=new TransactionTemplate(manager);this.from=from;this.enabled=enabled;}
 public void enqueue(String email,String subject,String text){UUID id=UUID.randomUUID();db.update("INSERT INTO mail_outbox(id,recipient,subject,body_ciphertext) VALUES(?,?,?,?)",id,email,subject,tokens.encrypt("mail:"+id,text));}
 @Scheduled(initialDelay=20000,fixedDelay=5000) public void scheduled(){if(enabled)drain();}
 public void drain(){
  for(int i=0;i<10;i++){
   Map<String,Object> item=transactions.execute(tx->{
    db.update("UPDATE mail_outbox SET status='PENDING' WHERE status='PROCESSING' AND lease_until<CURRENT_TIMESTAMP");
    var rows=db.queryForList("SELECT * FROM mail_outbox WHERE status='PENDING' AND next_attempt_at<=CURRENT_TIMESTAMP ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED");if(rows.isEmpty())return null;
    var row=rows.getFirst();db.update("UPDATE mail_outbox SET status='PROCESSING',attempts=attempts+1,lease_until=? WHERE id=?",Timestamp.from(Instant.now().plusSeconds(120)),row.get("id"));return row;
   });
   if(item==null)return;
   try{SimpleMailMessage mail=new SimpleMailMessage();mail.setFrom(from);mail.setTo(item.get("recipient").toString());mail.setSubject(item.get("subject").toString());mail.setText(tokens.decrypt("mail:"+item.get("id"),item.get("body_ciphertext").toString()));sender.send(mail);db.update("UPDATE mail_outbox SET status='SENT',sent_at=CURRENT_TIMESTAMP,body_ciphertext='',lease_until=NULL WHERE id=?",item.get("id"));}
   catch(Exception failure){int attempts=((Number)item.get("attempts")).intValue()+1;db.update("UPDATE mail_outbox SET status=?,next_attempt_at=?,lease_until=NULL WHERE id=?",attempts>=8?"FAILED":"PENDING",Timestamp.from(Instant.now().plusSeconds(Math.min(3600,30L<<Math.min(attempts,6)))),item.get("id"));}
  }
 }
}
