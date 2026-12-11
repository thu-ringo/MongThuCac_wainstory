package vn.chamtrang;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
/** Runs the same access, publication, annotation and concurrent wallet suite on PostgreSQL. */
@EnabledIfEnvironmentVariable(named="RUN_POSTGRES_TESTS",matches="true")
@Testcontainers(disabledWithoutDocker=true)
@DirtiesContext(classMode=DirtiesContext.ClassMode.AFTER_CLASS)
class PostgresIntegrationTest extends CoreIntegrationTest {
 @Container static final PostgreSQLContainer<?> postgres=new PostgreSQLContainer<>("postgres:17-alpine");
 @DynamicPropertySource static void database(DynamicPropertyRegistry properties){
  properties.add("spring.datasource.url",postgres::getJdbcUrl);
  properties.add("spring.datasource.username",postgres::getUsername);
  properties.add("spring.datasource.password",postgres::getPassword);
 }
}
