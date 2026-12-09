package vn.chamtrang.catalog;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
@Component
public class SearchBackfill {
 private final JdbcTemplate db;
 public SearchBackfill(JdbcTemplate db){this.db=db;}
 @EventListener(ApplicationReadyEvent.class) public void initialize(){
  // Only legacy/seed rows are backfilled. New stories set this in their write transaction.
  for(var row:db.queryForList("SELECT id,title,author_name FROM stories WHERE search_text IS NULL"))
   db.update("UPDATE stories SET search_text=? WHERE id=?",CatalogService.fold(row.get("title")+" "+row.get("author_name")),row.get("id"));
 }
}
