package vn.chamtrang;

import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import vn.chamtrang.identity.IdentityService;
import vn.chamtrang.wallet.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:finance-rbac;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1","app.demo=true","app.finance-owner-email=finance-owner@example.test","app.finance-separation=true","app.payout-mode=DEMO","app.payout-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="})
@AutoConfigureMockMvc class FinancePermissionIntegrationTest {
 @Autowired MockMvc mvc;@Autowired JdbcTemplate db;@Autowired IdentityService users;@Autowired FinanceAccess access;
 @Autowired WithdrawalService withdrawals;
 final String password="FinanceTest!2026";
 IdentityService.Profile admin(){var p=users.register(UUID.randomUUID()+"@example.test","Quản trị",password);db.update("UPDATE app_users SET role='ADMIN' WHERE id=?",p.id());return p;}
 IdentityService.Profile owner(){if(db.queryForObject("SELECT COUNT(*) FROM app_users WHERE email='finance-owner@example.test'",Integer.class)==0){var p=users.register("finance-owner@example.test","Phụ trách tài chính",password);db.update("UPDATE app_users SET role='ADMIN' WHERE id=?",p.id());}return users.profile("finance-owner@example.test");}
 @Test void adminWithoutFinanceGrantCannotReadOrApprove()throws Exception{
  var a=admin();mvc.perform(get("/api/v1/admin/finance").with(user(a.email()).roles("ADMIN"))).andExpect(status().isForbidden());
  mvc.perform(post("/api/v1/admin/finance/bank-accounts/"+UUID.randomUUID()+"/verify").with(user(a.email()).roles("ADMIN")).with(csrf()).contentType("application/json").content("{\"password\":\""+password+"\"}")).andExpect(status().isForbidden());
 }
 @Test void grantsAreImmediateAndRevocationDoesNotNeedNewSession()throws Exception{
  var o=owner();var a=admin();var principal=user(a.email()).roles("ADMIN");access.replace(o.email(),a.id(),List.of("APPROVE"));
  mvc.perform(get("/api/v1/admin/finance").with(principal)).andExpect(status().isOk()).andExpect(jsonPath("$.permissions.length()").value(2));
  mvc.perform(post("/api/v1/admin/finance/withdrawals/"+UUID.randomUUID()+"/action").with(principal).with(csrf()).contentType("application/json").content("{\"action\":\"BEGIN\",\"password\":\""+password+"\"}")).andExpect(status().isForbidden());
  access.replace(o.email(),a.id(),List.of());mvc.perform(get("/api/v1/admin/finance").with(principal)).andExpect(status().isForbidden());
 }
 @Test void ordinaryAdminCannotGrantSelfOrOthers()throws Exception{
  var a=admin();mvc.perform(put("/api/v1/admin/finance-permissions/"+a.id()).with(user(a.email()).roles("ADMIN")).with(csrf()).contentType("application/json").content("{\"permissions\":[\"EXECUTE\"],\"password\":\""+password+"\"}")).andExpect(status().isForbidden());
  assertThat(access.permissions(a.email())).isEmpty();
 }
 @Test void roleDemotionOverridesExistingFinanceGrant()throws Exception{
  var o=owner();var a=admin();access.replace(o.email(),a.id(),List.of("VIEW"));db.update("UPDATE app_users SET role='USER' WHERE id=?",a.id());
  mvc.perform(get("/api/v1/admin/finance").with(user(a.email()).roles("ADMIN"))).andExpect(status().isForbidden());
 }
 @Test void financeAndChapterResponsesAreNotCacheable()throws Exception{
  var o=owner();mvc.perform(get("/api/v1/admin/finance").with(user(o.email()).roles("ADMIN"))).andExpect(header().string("Cache-Control","no-store, private"));
  mvc.perform(get("/api/v1/chapters/"+UUID.randomUUID()+"/content")).andExpect(header().string("Cache-Control","no-store, private"));
 }
 @Test void approverCannotExecuteOwnApproval(){
  var a=users.register(UUID.randomUUID()+"@example.test","Tác giả kiểm thử",password);var reviewer=admin();var operator=admin();
  UUID bank=UUID.randomUUID(),request=UUID.randomUUID();
  db.update("INSERT INTO author_wallets(user_id,environment,reserved_vnd) VALUES(?,'DEMO',50000)",a.id());
  db.update("INSERT INTO author_bank_accounts(id,author_id,environment,bank_code,holder_name,account_ciphertext,account_masked,status) VALUES(?,?,'DEMO','VCB','TEST AUTHOR','test-only-ciphertext','***1234','VERIFIED')",bank,a.id());
  db.update("INSERT INTO withdrawal_requests(id,author_id,environment,bank_account_id,amount_vnd,idempotency_key,status,approved_by) VALUES(?,?,'DEMO',?,50000,?,'APPROVED',?)",request,a.id(),bank,UUID.randomUUID().toString(),reviewer.id());
  assertThatThrownBy(()->withdrawals.action(reviewer.id(),request,0,"BEGIN","",true)).isInstanceOfSatisfying(vn.chamtrang.common.Problem.class,p->assertThat(p.code).isEqualTo("FINANCE_SEPARATION_REQUIRED"));
  withdrawals.action(operator.id(),request,0,"BEGIN","",true);
  assertThat(db.queryForObject("SELECT status FROM withdrawal_requests WHERE id=?",String.class,request)).isEqualTo("PROCESSING");
 }
}
