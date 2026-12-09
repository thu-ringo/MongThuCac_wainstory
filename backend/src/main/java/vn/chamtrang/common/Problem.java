package vn.chamtrang.common;
public class Problem extends RuntimeException {
 public final int status; public final String code;
 public Problem(int status,String code,String message){super(message);this.status=status;this.code=code;}
 public static Problem bad(String message){return new Problem(400,"INVALID_REQUEST",message);}
 public static Problem missing(){return new Problem(404,"NOT_FOUND","Không tìm thấy nội dung này.");}
}
