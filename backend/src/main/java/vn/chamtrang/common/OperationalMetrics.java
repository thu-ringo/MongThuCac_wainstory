package vn.chamtrang.common;
import java.nio.file.*;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
@Component public class OperationalMetrics {
 public OperationalMetrics(JdbcTemplate db,MeterRegistry registry,@Value("${app.backup-status-path:}")String path){
  Gauge.builder("wain.backup.last.success.timestamp.seconds",()->{try{return path.isBlank()?0d:Double.parseDouble(Files.readString(Path.of(path)).strip());}catch(Exception ex){return 0d;}}).register(registry);
  Gauge.builder("wain.mail.outbox.failed",()->{try{return db.queryForObject("SELECT COUNT(*) FROM mail_outbox WHERE status='FAILED'",Double.class);}catch(Exception ex){return Double.NaN;}}).register(registry);
  Gauge.builder("wain.mail.outbox.pending",()->{try{return db.queryForObject("SELECT COUNT(*) FROM mail_outbox WHERE status IN ('PENDING','PROCESSING')",Double.class);}catch(Exception ex){return Double.NaN;}}).register(registry);
 }
}
