package vn.chamtrang.wallet;
import java.util.*;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import vn.chamtrang.common.Problem;
@Service public class FinanceCipher {
 private final byte[] key; private final SecureRandom random=new SecureRandom();
 public FinanceCipher(@Value("${app.payout-key:}")String raw){key=raw.isBlank()?new byte[0]:Base64.getDecoder().decode(raw);if(key.length!=0&&key.length!=32)throw new IllegalStateException("PAYOUT_ENCRYPTION_KEY must decode to 32 bytes");}
 public boolean ready(){return key.length==32;}
 public String encrypt(byte[] value){if(!ready())throw new Problem(503,"PAYOUT_UNAVAILABLE","Dịch vụ rút tiền chưa được cấu hình.");try{byte[] iv=new byte[12];random.nextBytes(iv);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));c.updateAAD("MTC:finance:v1".getBytes(java.nio.charset.StandardCharsets.UTF_8));byte[] data=c.doFinal(value);byte[] all=new byte[iv.length+data.length];System.arraycopy(iv,0,all,0,12);System.arraycopy(data,0,all,12,data.length);return Base64.getEncoder().encodeToString(all);}catch(Exception e){throw new IllegalStateException("Cannot encrypt private finance data",e);}}
 public byte[] decrypt(String value){try{byte[] all=Base64.getDecoder().decode(value);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOfRange(all,0,12)));c.updateAAD("MTC:finance:v1".getBytes(java.nio.charset.StandardCharsets.UTF_8));return c.doFinal(Arrays.copyOfRange(all,12,all.length));}catch(Exception e){throw new Problem(503,"PRIVATE_DATA_UNAVAILABLE","Chưa thể đọc dữ liệu riêng. Vui lòng liên hệ quản trị.");}}
}
