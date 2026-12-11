package vn.chamtrang.identity;
import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Bounded, single-instance throttling. Use a shared ingress limiter before horizontal scaling. */
public class ApiTrafficGuard extends OncePerRequestFilter {
 private record Window(long start,int count){}
 private final ConcurrentHashMap<String,Window> windows=new ConcurrentHashMap<>();private final AtomicLong swept=new AtomicLong();private final ClientAddress clients;private final SecurityTokens tokens;
 public ApiTrafficGuard(ClientAddress clients,SecurityTokens tokens){this.clients=clients;this.tokens=tokens;}
 private boolean admit(String key,int maximum,long now){
  long last=swept.get();if(now-last>60000&&swept.compareAndSet(last,now))windows.entrySet().removeIf(e->now-e.getValue().start>=60000);
  if(windows.size()>=20000&&!windows.containsKey(key))return false;
  var result=windows.compute(key,(k,v)->v==null||now-v.start>=60000?new Window(now,1):new Window(v.start,v.count+1));return result.count<=maximum;
 }
 @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)throws ServletException,IOException {
  String path=request.getRequestURI();if(!path.startsWith("/api/v1/")||path.equals("/api/v1/payments/sepay/webhook")){chain.doFilter(request,response);return;}
  long now=System.currentTimeMillis();String ip=tokens.mac("traffic-ip",clients.get(request));boolean allowed=admit("ip:"+ip,6000,now);
  if(path.equals("/api/v1/auth/login"))allowed&=admit("login:"+ip,120,now);
  var auth=SecurityContextHolder.getContext().getAuthentication();
  if(auth!=null&&auth.isAuthenticated()&&!auth.getName().equals("anonymousUser")){
   String user=tokens.mac("traffic-user",auth.getName());
   if(path.matches("/api/v1/chapters/[0-9a-fA-F-]{36}/content"))allowed&=admit("chapter:"+user,90,now);
   if(!request.getMethod().equals("GET"))allowed&=admit("write:"+user,300,now);
  }
  if(!allowed){response.setStatus(429);response.setHeader("Retry-After","60");response.setContentType("application/json;charset=UTF-8");response.getWriter().write("{\"code\":\"RATE_LIMIT\",\"message\":\"Bạn đang gửi yêu cầu quá nhanh. Vui lòng chờ một phút rồi thử lại.\"}");return;}
  chain.doFilter(request,response);
 }
}
