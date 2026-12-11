package vn.chamtrang.wallet;
import java.util.*;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.security.MessageDigest;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import vn.chamtrang.common.Problem;
import static vn.chamtrang.wallet.EarningsService.number;
@Service public class WithdrawalService {
 private final JdbcTemplate db;private final EarningsService earnings;private final FinanceCipher cipher;private final String mode;private final boolean separation;private final BankReferences bankReferences;private final vn.chamtrang.reading.UserNotifications notices;
 public WithdrawalService(JdbcTemplate db,EarningsService earnings,FinanceCipher cipher,@Value("${app.payout-mode:DISABLED}")String mode,@Value("${app.finance-separation:false}")boolean separation,BankReferences bankReferences,vn.chamtrang.reading.UserNotifications notices){this.db=db;this.earnings=earnings;this.cipher=cipher;this.mode=mode;this.separation=separation;this.bankReferences=bankReferences;this.notices=notices;}
 public boolean ready(){return cipher.ready()&&(earnings.environment().equals("DEMO")?mode.equals("DEMO"):mode.equals("MANUAL"));}
 private void requireReady(){if(!ready())throw new Problem(503,"PAYOUT_UNAVAILABLE","Rút tiền chưa được mở. Tiền thu nhập vẫn được ghi nhận.");}
 public Map<String,Object> summary(UUID user){
  String env=earnings.environment();var rows=db.queryForList("SELECT * FROM author_wallets WHERE user_id=? AND environment=?",user,env);var r=rows.isEmpty()?Map.<String,Object>of():rows.getFirst();
  return Map.of("environment",env,"ready",ready(),"mode",ready()?mode:"DISABLED","availableVnd",r.getOrDefault("available_vnd",0),"reservedVnd",r.getOrDefault("reserved_vnd",0),"paidVnd",r.getOrDefault("total_paid_vnd",0),"minimumVnd",50000,"coinValueVnd",1000,"authorRate",70,"recoverableDebtVnd",r.getOrDefault("recoverable_debt_vnd",0));
 }
 public List<Map<String,Object>> accounts(UUID user){return db.queryForList("SELECT id,bank_code,holder_name,account_masked,status,created_at FROM author_bank_accounts WHERE author_id=? AND environment=? ORDER BY created_at DESC LIMIT 100",user,earnings.environment());}
 public List<Map<String,Object>> history(UUID user){return db.queryForList("SELECT r.id,r.amount_vnd,r.status,r.reason,r.version,r.created_at,r.paid_at,b.bank_code,b.account_masked,b.holder_name FROM withdrawal_requests r JOIN author_bank_accounts b ON b.id=r.bank_account_id WHERE r.author_id=? AND r.environment=? ORDER BY r.created_at DESC,r.id DESC LIMIT 100",user,earnings.environment());}
 @Transactional public UUID account(UUID user,String bank,String holder,String account){
  requireReady();if(bank==null||!bank.matches("[A-Za-z0-9 _-]{2,40}")||holder==null||holder.strip().length()<3||holder.length()>160||account==null||!account.matches("[0-9]{6,30}"))throw Problem.bad("Kiểm tra ngân hàng, họ tên chính chủ và số tài khoản (6–30 chữ số).");
  earnings.lock(user,earnings.environment());if(accounts(user).size()>=10)throw Problem.bad("Mỗi tài khoản được lưu tối đa 10 ngân hàng.");
  UUID id=UUID.randomUUID();db.update("INSERT INTO author_bank_accounts(id,author_id,environment,bank_code,holder_name,account_ciphertext,account_masked) VALUES(?,?,?,?,?,?,?)",id,user,earnings.environment(),bank.strip(),holder.strip(),cipher.encrypt(account.getBytes(StandardCharsets.UTF_8)),"•••• "+account.substring(account.length()-4));audit(user,"BANK_ACCOUNT_ADDED",id,"Ngân hàng chờ xác minh; không ghi số tài khoản vào log");return id;
 }
 @Transactional public Map<String,Object> request(UUID user,UUID bank,long amount,String key){
  requireReady();if(key==null||!key.matches("[A-Za-z0-9:-]{8,100}")||bank==null||amount<50000||amount%1000!=0)throw Problem.bad("Rút tối thiểu 50 xu = 50.000đ, theo số xu nguyên.");
  String env=earnings.environment();var wallet=earnings.lock(user,env);if(number(wallet,"recoverable_debt_vnd")>0)throw new Problem(409,"EARNINGS_DEBT","Thu nhập có khoản cần thu hồi sau đối soát; chưa thể rút.");
  var old=db.queryForList("SELECT * FROM withdrawal_requests WHERE author_id=? AND idempotency_key=?",user,key);
  if(!old.isEmpty()){var r=old.getFirst();if(!bank.equals(r.get("bank_account_id"))||amount!=number(r,"amount_vnd")||!env.equals(r.get("environment")))throw new Problem(409,"IDEMPOTENCY_CONFLICT","Mã yêu cầu đã dùng cho nội dung khác.");return Map.of("id",r.get("id"),"status",r.get("status"));}
  var b=db.queryForList("SELECT * FROM author_bank_accounts WHERE id=? AND author_id=? AND environment=? AND status='VERIFIED'",bank,user,env);if(b.isEmpty())throw Problem.bad("Chọn ngân hàng chính chủ đã được quản trị xác minh.");
  if(number(wallet,"available_vnd")<amount)throw new Problem(409,"INSUFFICIENT_EARNINGS","Thu nhập khả dụng chưa đủ. Xu nạp để đọc không thể rút.");
  if(db.queryForObject("SELECT COUNT(*) FROM withdrawal_requests WHERE author_id=? AND environment=? AND status IN ('REQUESTED','APPROVED','PROCESSING','RECONCILIATION_REQUIRED')",Integer.class,user,env)>0)throw new Problem(409,"WITHDRAWAL_PENDING","Bạn đang có một yêu cầu chờ xử lý.");
  UUID id=UUID.randomUUID();db.update("INSERT INTO withdrawal_requests(id,author_id,environment,bank_account_id,amount_vnd,idempotency_key) VALUES(?,?,?,?,?,?)",id,user,env,bank,amount,key);earnings.reserve(user,env,id,amount);audit(user,"WITHDRAWAL_REQUESTED",id,"Giữ "+amount+" VND · "+env);return Map.of("id",id,"status","REQUESTED");
 }
 public Map<String,Object> admin(){String env=earnings.environment();return Map.of("environment",env,"ready",ready(),"accounts",db.queryForList("SELECT b.id,b.author_id,b.bank_code,b.holder_name,b.account_masked,b.status,u.display_name FROM author_bank_accounts b JOIN app_users u ON u.id=b.author_id WHERE b.environment=? ORDER BY b.created_at DESC LIMIT 100",env),"requests",db.queryForList("SELECT r.*,b.bank_code,b.account_masked,b.holder_name,u.display_name,p.id attempt_id,p.bank_reference,p.evidence_asset_id FROM withdrawal_requests r JOIN author_bank_accounts b ON b.id=r.bank_account_id JOIN app_users u ON u.id=r.author_id LEFT JOIN payout_attempts p ON p.withdrawal_id=r.id WHERE r.environment=? ORDER BY r.created_at DESC LIMIT 100",env));}
 @Transactional public String reveal(UUID admin,UUID bank){requireReady();var b=db.queryForList("SELECT * FROM author_bank_accounts WHERE id=? AND environment=?",bank,earnings.environment()).stream().findFirst().orElseThrow(Problem::missing);if(admin.equals(b.get("author_id")))throw Problem.bad("Không được tự xử lý ngân hàng của mình.");audit(admin,"BANK_ACCOUNT_REVEALED",bank,"Xem số tài khoản để đối chiếu/chuyển khoản");return new String(cipher.decrypt((String)b.get("account_ciphertext")),StandardCharsets.UTF_8);}
 @Transactional public void verifyBank(UUID admin,UUID bank){requireReady();var b=db.queryForList("SELECT * FROM author_bank_accounts WHERE id=? AND environment=? FOR UPDATE",bank,earnings.environment()).stream().findFirst().orElseThrow(Problem::missing);if(admin.equals(b.get("author_id")))throw Problem.bad("Không tự xác minh ngân hàng của mình.");db.update("UPDATE author_bank_accounts SET status='VERIFIED',verified_by=? WHERE id=?",admin,bank);audit(admin,"BANK_ACCOUNT_VERIFIED",bank,"Đã kiểm tra thông tin chính chủ");}
 private Map<String,Object> lockRequest(UUID id){
  var first=db.queryForList("SELECT author_id,environment FROM withdrawal_requests WHERE id=?",id).stream().findFirst().orElseThrow(Problem::missing);if(!earnings.environment().equals(first.get("environment")))throw Problem.missing();earnings.lock((UUID)first.get("author_id"),(String)first.get("environment"));return db.queryForMap("SELECT * FROM withdrawal_requests WHERE id=? FOR UPDATE",id);
 }
 private void checkAdmin(UUID admin,Map<String,Object> r,long version){if(admin.equals(r.get("author_id")))throw Problem.bad("Không được tự duyệt/chi tiền cho mình.");if(number(r,"version")!=version)throw new Problem(409,"VERSION_CONFLICT","Yêu cầu đã thay đổi. Hãy tải lại.");}
 @Transactional public void action(UUID actor,UUID id,long version,String action,String reason,boolean admin){
  requireReady();var r=lockRequest(id);String status=(String)r.get("status"),env=(String)r.get("environment");UUID author=(UUID)r.get("author_id");
  if(admin)checkAdmin(actor,r,version);else if(!actor.equals(author)||number(r,"version")!=version)throw Problem.missing();
  if(action==null||!Set.of("APPROVE","REJECT","BEGIN","UNKNOWN","CANCEL").contains(action)||reason==null||reason.length()>1000)throw Problem.bad("Thao tác không hợp lệ.");
  if(action.equals("CANCEL")&&!actor.equals(author))throw Problem.bad("Chỉ tác giả có thể hủy yêu cầu của mình.");
  if(!admin&&!action.equals("CANCEL"))throw new Problem(403,"FORBIDDEN","Không có quyền.");
  String next;
  switch(action){
   case "APPROVE" -> {if(!status.equals("REQUESTED"))throw conflict();next="APPROVED";db.update("UPDATE withdrawal_requests SET approved_by=? WHERE id=?",actor,id);}
   case "BEGIN" -> {if(!status.equals("APPROVED"))throw conflict();if(number(earnings.lock(author,env),"recoverable_debt_vnd")>0)throw new Problem(409,"EARNINGS_DEBT","Cần xử lý khoản thu hồi trước khi chi tiền.");requireSeparate(actor,r);next="PROCESSING";db.update("INSERT INTO payout_attempts(id,withdrawal_id,operator_id,status) VALUES(?,?,?,'PROCESSING')",UUID.randomUUID(),id,actor);}
   case "UNKNOWN" -> {if(!status.equals("PROCESSING"))throw conflict();next="RECONCILIATION_REQUIRED";db.update("UPDATE payout_attempts SET status='UNKNOWN' WHERE withdrawal_id=?",id);}
   default -> {if(!(action.equals("CANCEL")?status.equals("REQUESTED"):Set.of("REQUESTED","APPROVED").contains(status)))throw conflict();if(action.equals("REJECT")&&reason.strip().length()<5)throw Problem.bad("Cần lý do từ chối.");next=action.equals("CANCEL")?"CANCELLED":"REJECTED";long amount=number(r,"amount_vnd");db.update("UPDATE author_wallets SET available_vnd=available_vnd+?,reserved_vnd=reserved_vnd-?,version=version+1 WHERE user_id=? AND environment=?",amount,amount,author,env);db.update("UPDATE withdrawal_allocations SET status='RELEASED' WHERE withdrawal_id=?",id);earnings.journal(author,env,"RELEASE","release:"+id,actor,new String[]{"author:reserved","author:available"},new long[]{-amount,amount});earnings.settleDebt(author,env,actor,"recover-release:"+id);}
  }
  db.update("UPDATE withdrawal_requests SET status=?,reason=?,version=version+1 WHERE id=?",next,reason.strip(),id);audit(actor,"WITHDRAWAL_"+action,id,env+" · "+next);
 }
 @Transactional public UUID evidence(UUID admin,MultipartFile file){
  requireReady();if(file==null||file.isEmpty()||file.getSize()>2_000_000)throw Problem.bad("Chứng từ phải là ảnh PNG/JPEG dưới 2 MB.");
  try(var input=ImageIO.createImageInputStream(file.getInputStream())){var readers=ImageIO.getImageReaders(input);if(!readers.hasNext())throw Problem.bad("Chỉ hỗ trợ ảnh PNG/JPEG.");var reader=readers.next();byte[] bytes;try{String format=reader.getFormatName().toLowerCase(Locale.ROOT);if(!Set.of("png","jpeg","jpg").contains(format))throw Problem.bad("Chỉ hỗ trợ PNG/JPEG.");reader.setInput(input);if(reader.getWidth(0)>4000||reader.getHeight(0)>4000)throw Problem.bad("Ảnh tối đa 4000×4000.");var image=reader.read(0);var out=new ByteArrayOutputStream();ImageIO.write(image,"png",out);bytes=out.toByteArray();}finally{reader.dispose();}
   UUID id=UUID.randomUUID();String hash=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));db.update("INSERT INTO private_assets(id,owner_id,environment,ciphertext,mime_type,checksum) VALUES(?,?,?,?,'image/png',?)",id,admin,earnings.environment(),cipher.encrypt(bytes),hash);audit(admin,"PAYOUT_EVIDENCE_ADDED",id,"Chứng từ riêng, đã tái mã hóa ảnh");return id;
  }catch(Problem p){throw p;}catch(Exception e){throw Problem.bad("Không đọc được ảnh chứng từ.");}
 }
 public byte[] evidence(UUID id){return cipher.decrypt(db.queryForList("SELECT ciphertext FROM private_assets WHERE id=? AND environment=?",id,earnings.environment()).stream().findFirst().orElseThrow(Problem::missing).get("ciphertext").toString());}
 @Transactional public void paid(UUID admin,UUID id,long version,String reference,long amount,UUID evidence){
  reference=reference==null?null:reference.strip().toUpperCase(Locale.ROOT);
  requireReady();var r=lockRequest(id);checkAdmin(admin,r,version);requireSeparate(admin,r);if(!Set.of("PROCESSING","RECONCILIATION_REQUIRED").contains((String)r.get("status")))throw conflict();
  if(reference==null||!reference.matches("[A-Za-z0-9:/_.-]{6,180}")||amount!=number(r,"amount_vnd")||evidence==null||db.queryForObject("SELECT COUNT(*) FROM private_assets WHERE id=? AND environment=? AND owner_id=?",Integer.class,evidence,earnings.environment(),admin)!=1)throw Problem.bad("Cần đúng số tiền, mã ngân hàng hợp lệ và chứng từ đã tải bởi bạn.");
  if(db.queryForObject("SELECT COUNT(*) FROM payout_attempts WHERE bank_reference=?",Integer.class,reference)>0)throw new Problem(409,"BANK_REFERENCE_USED","Mã chuyển khoản đã được dùng.");
  String env=(String)r.get("environment");UUID author=(UUID)r.get("author_id");
  bankReferences.claim(reference,env,id,null,amount);
  db.update("UPDATE payout_attempts SET status='SUCCEEDED',bank_reference=?,actual_amount_vnd=?,evidence_asset_id=?,confirmed_by=?,confirmed_at=CURRENT_TIMESTAMP WHERE withdrawal_id=?",reference,amount,evidence,admin,id);
  db.update("UPDATE author_wallets SET reserved_vnd=reserved_vnd-?,total_paid_vnd=total_paid_vnd+?,version=version+1 WHERE user_id=? AND environment=?",amount,amount,author,env);
  db.update("UPDATE withdrawal_allocations SET status='PAID' WHERE withdrawal_id=?",id);earnings.journal(author,env,"PAYOUT","paid:"+id,admin,new String[]{"author:reserved","system:bank_paid"},new long[]{-amount,amount});
  db.update("UPDATE withdrawal_requests SET status='PAID',version=version+1,paid_at=CURRENT_TIMESTAMP WHERE id=?",id);audit(admin,"WITHDRAWAL_PAID",id,env+" · "+amount+" VND · "+reference);
 }

 @Transactional public void resolveFailed(UUID admin,UUID id,long version,String reference,UUID evidence,String reason){
  requireReady();var r=lockRequest(id);checkAdmin(admin,r,version);requireSeparate(admin,r);
  reference=reference==null?null:reference.strip().toUpperCase(Locale.ROOT);
  if(!"RECONCILIATION_REQUIRED".equals(r.get("status")))throw conflict();
  if(reference==null||!reference.matches("[A-Z0-9:/_.-]{6,180}")||reason==null||reason.strip().length()<10||reason.length()>1000||evidence==null||db.queryForObject("SELECT COUNT(*) FROM private_assets WHERE id=? AND environment=? AND owner_id=?",Integer.class,evidence,earnings.environment(),admin)!=1)throw Problem.bad("Cần mã tra soát ngân hàng, chứng từ của bạn và lý do xác nhận không có tiền chi (10–1000 ký tự).");
  if(db.queryForObject("SELECT COUNT(*) FROM payout_attempts WHERE bank_reference=?",Integer.class,reference)>0)throw new Problem(409,"BANK_REFERENCE_USED","Mã ngân hàng đã được dùng.");
  String env=(String)r.get("environment");UUID author=(UUID)r.get("author_id");long amount=number(r,"amount_vnd");
  bankReferences.claim(reference,env,id,null,0);
  db.update("UPDATE payout_attempts SET status='FAILED',bank_reference=?,actual_amount_vnd=0,evidence_asset_id=?,confirmed_by=?,confirmed_at=CURRENT_TIMESTAMP WHERE withdrawal_id=?",reference,evidence,admin,id);
  db.update("UPDATE author_wallets SET reserved_vnd=reserved_vnd-?,available_vnd=available_vnd+?,version=version+1 WHERE user_id=? AND environment=?",amount,amount,author,env);
  db.update("UPDATE withdrawal_allocations SET status='RELEASED' WHERE withdrawal_id=?",id);
  earnings.journal(author,env,"RELEASE","release:"+id,admin,new String[]{"author:reserved","author:available"},new long[]{-amount,amount});earnings.settleDebt(author,env,admin,"recover-release:"+id);
  db.update("UPDATE withdrawal_requests SET status='REJECTED',reason=?,version=version+1 WHERE id=?",reason.strip(),id);
  audit(admin,"PAYOUT_CONFIRMED_FAILED",id,env+" · "+reference+" · Không có tiền chi, trả lại thu nhập khả dụng");
 }
 private void requireSeparate(UUID actor,Map<String,Object> r){if(separation&&actor.equals(r.get("approved_by")))throw new Problem(403,"FINANCE_SEPARATION_REQUIRED","Người duyệt yêu cầu phải khác người thực hiện chi và xác nhận đối soát.");}
 private Problem conflict(){return new Problem(409,"WITHDRAWAL_STATE","Trạng thái không cho phép thao tác này. Tiền chưa rõ kết quả phải được đối soát, không tự hoàn/rút lại.");}
 private void notifyState(String action,UUID target){
  if(action.startsWith("WITHDRAWAL_")||action.equals("PAYOUT_CONFIRMED_FAILED"))for(var r:db.queryForList("SELECT author_id,amount_vnd,status,version FROM withdrawal_requests WHERE id=?",target))notices.push((UUID)r.get("author_id"),"withdraw:"+target+":"+r.get("version"),"wallet","Yêu cầu rút thu nhập đã cập nhật",r.get("amount_vnd")+" VNĐ · "+r.get("status"),"/rut-tien");
  if(action.equals("BANK_ACCOUNT_VERIFIED"))for(var r:db.queryForList("SELECT author_id,bank_code,account_masked FROM author_bank_accounts WHERE id=?",target))notices.push((UUID)r.get("author_id"),"bank-verified:"+target,"wallet","Ngân hàng nhận tiền đã được xác minh",r.get("bank_code")+" · "+r.get("account_masked"),"/rut-tien");
 }
 private void audit(UUID actor,String action,UUID target,String detail){notifyState(action,target);db.update("INSERT INTO audit_events(id,actor_id,action,target_id,detail) VALUES(?,?,?,?,?)",UUID.randomUUID(),actor,action,target,detail);}
}
