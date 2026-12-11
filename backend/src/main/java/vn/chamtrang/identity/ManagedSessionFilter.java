package vn.chamtrang.identity;
import java.io.IOException;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Registered in the security chain only. All sessions created by /auth/login are managed. */
public class ManagedSessionFilter extends OncePerRequestFilter {
 private final AccountSessions sessions;
 public ManagedSessionFilter(AccountSessions sessions){this.sessions=sessions;}
 @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException{
  var auth=SecurityContextHolder.getContext().getAuthentication();var session=req.getSession(false);
  if(auth!=null&&session!=null&&session.getAttribute(AccountSessions.ID)!=null&&!sessions.valid(session,auth.getName())){
   session.invalidate();SecurityContextHolder.clearContext();res.setStatus(401);res.setContentType("application/json;charset=UTF-8");res.getWriter().write("{\"code\":\"SESSION_REVOKED\",\"message\":\"Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.\"}");return;
  }chain.doFilter(req,res);
 }
}
