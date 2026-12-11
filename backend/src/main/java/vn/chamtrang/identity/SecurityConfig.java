package vn.chamtrang.identity;
import org.springframework.context.annotation.*;
import org.springframework.security.authentication.*;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
@Configuration
@EnableMethodSecurity
public class SecurityConfig {
 @Bean PasswordEncoder passwordEncoder(){return new BCryptPasswordEncoder(11);}
 @Bean AuthenticationManager authenticationManager(IdentityService users,PasswordEncoder encoder){DaoAuthenticationProvider p=new DaoAuthenticationProvider(users);p.setPasswordEncoder(encoder);return new ProviderManager(p);}
 @Bean SecurityFilterChain chain(HttpSecurity http,AccountSessions sessions,ClientAddress clients,SecurityTokens tokens)throws Exception {
  http.addFilterAfter(new ManagedSessionFilter(sessions),org.springframework.security.web.context.SecurityContextHolderFilter.class);
  http.addFilterAfter(new ApiTrafficGuard(clients,tokens),org.springframework.security.web.authentication.AnonymousAuthenticationFilter.class);
  http.authorizeHttpRequests(a->a.requestMatchers("/actuator/prometheus").permitAll());
  http.csrf(c->c.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse()).csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()).ignoringRequestMatchers("/api/v1/payments/mock/callback","/api/v1/payments/sepay/webhook"));
  http.authorizeHttpRequests(a->a.requestMatchers("/actuator/health","/media/**","/api/v1/auth/**","/api/v1/payments/mock/callback","/api/v1/payments/sepay/webhook","/api/v1/tracking/events","/api/v1/ai/status").permitAll().requestMatchers(org.springframework.http.HttpMethod.GET,"/api/v1/stories/**","/api/v1/chapters/**","/api/v1/packages","/api/v1/config").permitAll().requestMatchers("/api/v1/admin/**","/api/v1/author/analytics").hasRole("ADMIN").requestMatchers("/api/v1/author/**").hasRole("USER").anyRequest().authenticated());
  http.exceptionHandling(e->e.authenticationEntryPoint((q,r,x)->{r.setStatus(401);r.setContentType("application/json;charset=UTF-8");r.getWriter().write("{\"code\":\"LOGIN_REQUIRED\",\"message\":\"Bạn cần đăng nhập để tiếp tục.\"}");}).accessDeniedHandler((q,r,x)->{r.setStatus(403);r.setContentType("application/json;charset=UTF-8");r.getWriter().write("{\"code\":\"FORBIDDEN\",\"message\":\"Phiên làm việc đã thay đổi hoặc bạn chưa có quyền. Vui lòng thử lại.\"}");}));
  http.requestCache(c->c.disable()).formLogin(c->c.disable()).httpBasic(c->c.disable()).logout(c->c.disable());
  return http.build();
 }
}
