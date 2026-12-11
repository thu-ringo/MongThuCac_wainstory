package vn.chamtrang.identity;

import java.util.*;
import java.security.*;
import java.nio.charset.StandardCharsets;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Purpose-bound encryption and MACs. Dedicated key is required by the production guard. */
@Component public class SecurityTokens {
 private final byte[] key;private final SecureRandom random=new SecureRandom();
 public SecurityTokens(@Value("${app.security-key:}")String raw,@Value("${app.otp-secret}")String fallback){
  try{key=raw.isBlank()?MessageDigest.getInstance("SHA-256").digest(("development-security:"+fallback).getBytes(StandardCharsets.UTF_8)):Base64.getDecoder().decode(raw);if(key.length!=32)throw new IllegalStateException("SECURITY_ENCRYPTION_KEY must decode to 32 bytes");}catch(GeneralSecurityException e){throw new IllegalStateException(e);}
 }
 public String token(){byte[] value=new byte[32];random.nextBytes(value);return Base64.getUrlEncoder().withoutPadding().encodeToString(value);}
 public String otp(){return String.format(Locale.ROOT,"%06d",random.nextInt(1000000));}
 public String mac(String purpose,String value){try{Mac mac=Mac.getInstance("HmacSHA256");mac.init(new SecretKeySpec(key,"HmacSHA256"));return HexFormat.of().formatHex(mac.doFinal((purpose+":"+value).getBytes(StandardCharsets.UTF_8)));}catch(GeneralSecurityException e){throw new IllegalStateException(e);}}
 public boolean matches(String a,String b){return a!=null&&b!=null&&MessageDigest.isEqual(a.getBytes(StandardCharsets.US_ASCII),b.getBytes(StandardCharsets.US_ASCII));}
 public String encrypt(String purpose,String text){try{byte[] iv=new byte[12];random.nextBytes(iv);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));c.updateAAD(purpose.getBytes(StandardCharsets.UTF_8));byte[] encrypted=c.doFinal(text.getBytes(StandardCharsets.UTF_8));byte[] all=new byte[iv.length+encrypted.length];System.arraycopy(iv,0,all,0,12);System.arraycopy(encrypted,0,all,12,encrypted.length);return Base64.getEncoder().encodeToString(all);}catch(GeneralSecurityException e){throw new IllegalStateException("Cannot encrypt security data",e);}}
 public String decrypt(String purpose,String value){try{byte[] all=Base64.getDecoder().decode(value);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOfRange(all,0,12)));c.updateAAD(purpose.getBytes(StandardCharsets.UTF_8));return new String(c.doFinal(Arrays.copyOfRange(all,12,all.length)),StandardCharsets.UTF_8);}catch(Exception e){throw new IllegalStateException("Security data cannot be decrypted; verify key and backup",e);}}
}
