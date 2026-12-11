package vn.chamtrang.common;

import java.util.*;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Fail closed before ApplicationRunner seeders or application traffic. No secret values in errors. */
@Component @Profile("production")
public class ProductionGuard implements InitializingBean {
 private final Environment env;
 public ProductionGuard(Environment env){this.env=env;}
 private String value(String key){return env.getProperty(key,"");}
 @Override public void afterPropertiesSet(){validate(env);}
 public static void validate(Environment env){
  var guard=new ProductionGuard(env);var failures=new ArrayList<String>();
  if(!guard.value("spring.datasource.url").startsWith("jdbc:postgresql:"))failures.add("PostgreSQL is required");
  if(env.getProperty("app.demo",Boolean.class,true))failures.add("APP_DEMO must be false");
  if(!env.getProperty("server.servlet.session.cookie.secure",Boolean.class,false))failures.add("Secure session cookies are required");
  String secret=guard.value("app.otp-secret");
  if(secret.length()<32||secret.startsWith("local-")||secret.chars().distinct().count()<12)failures.add("OTP_SECRET must be a strong deployment secret");
  if(guard.value("spring.datasource.password").isBlank())failures.add("DATABASE_PASSWORD is required");
  try{byte[] key=Base64.getDecoder().decode(guard.value("app.security-key"));if(key.length!=32||Arrays.equals(key,new byte[32]))throw new IllegalArgumentException();}catch(Exception ex){failures.add("Configure a dedicated 32-byte SECURITY_ENCRYPTION_KEY");}
  if(!env.getProperty("app.finance-mfa-required",Boolean.class,false))failures.add("Financial MFA must be required");
  if(!guard.value("APP_TEST_ADMIN_PASSWORD").isBlank())failures.add("Remove APP_TEST_ADMIN_PASSWORD from production");
  String payment=guard.value("app.payment-mode"),payout=guard.value("app.payout-mode");
  if(!Set.of("SEPAY","DISABLED").contains(payment))failures.add("PAYMENT_MODE must be SEPAY or DISABLED");
  if(!Set.of("MANUAL","DISABLED").contains(payout))failures.add("PAYOUT_MODE must be MANUAL or DISABLED");
  if(payment.equals("SEPAY")&&(guard.value("app.sepay.webhook-key").length()<32||guard.value("app.sepay.account").isBlank()||guard.value("app.sepay.bank").isBlank()||guard.value("app.sepay.name").isBlank()))failures.add("Configure the SePay recipient and webhook secret");
  if(payout.equals("MANUAL")){
   try{byte[] key=Base64.getDecoder().decode(guard.value("app.payout-key"));if(key.length!=32||Arrays.equals(key,new byte[32]))throw new IllegalArgumentException();}catch(Exception ex){failures.add("Configure a non-default 32-byte PAYOUT_ENCRYPTION_KEY");}
   if(!guard.value("app.finance-owner-email").contains("@"))failures.add("FINANCE_OWNER_EMAIL is required for payouts");
   if(!env.getProperty("app.finance-separation",Boolean.class,false))failures.add("Finance approval and execution must be separated");
  }
  String host=guard.value("spring.mail.host");
  if(host.isBlank()||Set.of("localhost","127.0.0.1").contains(host))failures.add("Configure a production SMTP server");
  if(!env.getProperty("spring.mail.properties.mail.smtp.starttls.required",Boolean.class,false))failures.add("SMTP STARTTLS must be required");
  if(!failures.isEmpty())throw new IllegalStateException("Unsafe production configuration: "+String.join("; ",failures));
 }
}
