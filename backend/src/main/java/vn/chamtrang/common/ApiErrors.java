package vn.chamtrang.common;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
@RestControllerAdvice
public class ApiErrors {
 @ExceptionHandler(Problem.class) ResponseEntity<?> problem(Problem p){return ResponseEntity.status(p.status).body(Map.of("code",p.code,"message",p.getMessage()));}
 @ExceptionHandler(MethodArgumentNotValidException.class) ResponseEntity<?> invalid(MethodArgumentNotValidException e){return ResponseEntity.badRequest().body(Map.of("code","VALIDATION_ERROR","message",e.getBindingResult().getFieldErrors().stream().map(x->x.getField()+": "+x.getDefaultMessage()).findFirst().orElse("Dữ liệu không hợp lệ.")));}
 @ExceptionHandler({IllegalArgumentException.class,HttpMessageNotReadableException.class}) ResponseEntity<?> malformed(Exception e){return ResponseEntity.badRequest().body(Map.of("code","INVALID_REQUEST","message","Dữ liệu gửi lên không hợp lệ."));}
 @ExceptionHandler(DataIntegrityViolationException.class) ResponseEntity<?> conflict(Exception e){return ResponseEntity.status(409).body(Map.of("code","CONFLICT","message","Dữ liệu đã tồn tại hoặc vừa thay đổi. Hãy tải lại và thử lại."));}
 @ExceptionHandler(MaxUploadSizeExceededException.class) ResponseEntity<?> size(Exception e){return ResponseEntity.status(413).body(Map.of("code","FILE_TOO_LARGE","message","Tệp vượt quá kích thước cho phép. Ảnh bìa tối đa 5 MB; chứng từ chi trả tối đa 2 MB."));}
}
