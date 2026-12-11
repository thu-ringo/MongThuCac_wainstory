package vn.chamtrang.wallet;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.dao.DuplicateKeyException;
import vn.chamtrang.common.Problem;
@Service public class BankReferences {
 private final JdbcTemplate db;public BankReferences(JdbcTemplate db){this.db=db;}
 /** Must be inside the caller's financial transaction. */
 public void claim(String reference,String env,UUID withdrawal,UUID refund,long amount){try{db.update("INSERT INTO bank_transfer_references(reference,environment,withdrawal_id,refund_id,actual_amount_vnd) VALUES(?,?,?,?,?)",reference,env,withdrawal,refund,amount);}catch(DuplicateKeyException conflict){throw new Problem(409,"BANK_REFERENCE_USED","Mã ngân hàng đã được dùng cho một khoản chi hoặc tra soát khác.");}}
}
