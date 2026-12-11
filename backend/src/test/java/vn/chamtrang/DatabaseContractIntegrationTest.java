package vn.chamtrang;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={
 "spring.datasource.url=jdbc:h2:mem:dbcontract;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
 "app.demo=false","app.payout-mode=DISABLED"
})
@Transactional
class DatabaseContractIntegrationTest {
 @Autowired JdbcTemplate db;
 UUID author,other,story,otherStory,chapter,otherChapter,revision;
 @BeforeEach void createStructure(){
  author=UUID.randomUUID();other=UUID.randomUUID();story=UUID.randomUUID();otherStory=UUID.randomUUID();
  chapter=UUID.randomUUID();otherChapter=UUID.randomUUID();revision=UUID.randomUUID();
  for(UUID user:new UUID[]{author,other})db.update("INSERT INTO app_users(id,email,password_hash,display_name) VALUES(?,?,?,'Schema check')",user,user+"@example.invalid","test-hash-only");
  for(UUID work:new UUID[]{story,otherStory})db.update("INSERT INTO stories(id,slug,owner_id,title,author_name,synopsis,genre,cover_url,status) VALUES(?,?,?,'Schema check','Author','','Văn học','','DRAFT')",work,work.toString(),author);
  db.update("INSERT INTO chapters(id,story_id,sequence,title,draft_html) VALUES(?,?,1,'Chapter','Text')",chapter,story);
  db.update("INSERT INTO chapters(id,story_id,sequence,title,draft_html) VALUES(?,?,1,'Chapter','Other text')",otherChapter,otherStory);
  db.update("INSERT INTO chapter_revisions(id,chapter_id,html_body,blocks_json,char_count,checksum) VALUES(?,?,'Text','[]',4,?)",revision,chapter,"a".repeat(64));
 }
 @Test void publishedRevisionMustBelongToChapter(){
  assertThrows(DataIntegrityViolationException.class,()->db.update("UPDATE chapters SET published_revision=? WHERE id=?",revision,otherChapter));
  assertEquals(1,db.update("UPDATE chapters SET published_revision=? WHERE id=?",revision,chapter));
 }
 @Test void progressMustPointToChapterInTheSameStory(){
  assertThrows(DataIntegrityViolationException.class,()->db.update("INSERT INTO reading_progress(user_id,story_id,chapter_id,version) VALUES(?,?,?,0)",author,otherStory,chapter));
  assertEquals(1,db.update("INSERT INTO reading_progress(user_id,story_id,chapter_id,version) VALUES(?,?,?,0)",author,story,chapter));
 }
 @Test void withdrawalBankMustMatchAuthorAndEnvironment(){
  UUID bank=UUID.randomUUID();
  db.update("INSERT INTO author_bank_accounts(id,author_id,environment,bank_code,holder_name,account_ciphertext,account_masked,status) VALUES(?,?,'DEMO','TEST','Author','fixture-ciphertext','***1234','VERIFIED')",bank,author);
  assertThrows(DataIntegrityViolationException.class,()->db.update("INSERT INTO withdrawal_requests(id,author_id,environment,bank_account_id,amount_vnd,idempotency_key) VALUES(?,?,'DEMO',?,50000,?)",UUID.randomUUID(),other,bank,UUID.randomUUID().toString()));
  assertThrows(DataIntegrityViolationException.class,()->db.update("INSERT INTO withdrawal_requests(id,author_id,environment,bank_account_id,amount_vnd,idempotency_key) VALUES(?,?,'LIVE',?,50000,?)",UUID.randomUUID(),author,bank,UUID.randomUUID().toString()));
 }
 @Test void roleIsUserOrAdminRatherThanASecondAuthorAccount(){
  assertThrows(DataIntegrityViolationException.class,()->db.update("UPDATE app_users SET role='AUTHOR' WHERE id=?",author));
 }
 @Test void textColumnRoundTripsLongVietnameseContent(){
  String content="Trăng sáng trên Wain Story. ".repeat(10000);
  db.update("UPDATE chapters SET draft_html=? WHERE id=?",content,chapter);
  assertEquals(content,db.queryForObject("SELECT draft_html FROM chapters WHERE id=?",String.class,chapter));
 }
}
