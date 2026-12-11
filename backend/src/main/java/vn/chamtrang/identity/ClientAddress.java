package vn.chamtrang.identity;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
@Component public class ClientAddress {
 private final boolean trusted;public ClientAddress(@Value("${app.trusted-proxy-header:false}")boolean trusted){this.trusted=trusted;}
 public String get(HttpServletRequest request){String value=request.getHeader("X-Wain-Client-IP");return trusted&&value!=null&&value.length()<=64&&value.matches("[0-9a-fA-F:.]+")?value:request.getRemoteAddr();}
}
