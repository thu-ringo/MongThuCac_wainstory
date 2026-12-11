package vn.chamtrang.common;

import java.io.IOException;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Paid chapter text, balances and private profiles must never enter shared caches. */
@Component public class ApiPrivacyFilter extends OncePerRequestFilter {
 @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException {
  if(req.getRequestURI().startsWith("/api/")){
   res.setHeader("Cache-Control","no-store, private");
   res.setHeader("Pragma","no-cache");
   res.setHeader("X-Robots-Tag","noindex, noarchive");
  }
  chain.doFilter(req,res);
 }
}
