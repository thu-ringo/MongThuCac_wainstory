package vn.chamtrang.storage;
import java.nio.file.*;
import java.awt.image.BufferedImage;
import java.awt.Color;
import java.security.Principal;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.chamtrang.common.Problem;
import vn.chamtrang.identity.IdentityService;
@RestController
public class CoverController {
 private final Path root;private final IdentityService users;private final JdbcTemplate db;
 public CoverController(@Value("${app.storage-path}")String path,IdentityService users,JdbcTemplate db)throws Exception{this.root=Path.of(path).toAbsolutePath().normalize();Files.createDirectories(root);this.users=users;this.db=db;}
 @PostMapping("/api/v1/covers") public Object upload(@RequestParam("file")MultipartFile file,Principal principal)throws Exception{
  return uploadAsset(file,principal,false);
 }
 @PostMapping("/api/v1/avatars") public Object avatar(@RequestParam("file")MultipartFile file,Principal principal)throws Exception{
  return uploadAsset(file,principal,true);
 }
 private Object uploadAsset(MultipartFile file,Principal principal,boolean avatar)throws Exception{
  if(file.isEmpty()||file.getSize()>5*1024*1024)throw Problem.bad("Ảnh phải có dung lượng dưới 5 MB.");
  BufferedImage decoded;
  try(ImageInputStream input=ImageIO.createImageInputStream(file.getInputStream())){
   Iterator<ImageReader> readers=ImageIO.getImageReaders(input);if(!readers.hasNext())throw Problem.bad("Chỉ nhận ảnh JPEG hoặc PNG.");ImageReader reader=readers.next();
   try{reader.setInput(input);String format=reader.getFormatName().toLowerCase();int w=reader.getWidth(0),h=reader.getHeight(0);boolean dimensions=avatar?w>=128&&w<=2048&&w==h:w>=360&&h>=640&&w<=1440&&h<=2560&&(long)w*16==(long)h*9;if(!List.of("jpeg","jpg","png").contains(format)||!dimensions)throw Problem.bad(avatar?"Hãy cắt avatar thành ảnh vuông, từ 128 đến 2048 px.":"Hãy cắt bìa đúng tỷ lệ 9:16, từ 360×640 đến 1440×2560 px.");decoded=reader.read(0);}finally{reader.dispose();}
  }
  int width=avatar?256:720,height=avatar?256:1280;
  BufferedImage clean=new BufferedImage(width,height,BufferedImage.TYPE_INT_RGB);var graphics=clean.createGraphics();graphics.setColor(Color.WHITE);graphics.fillRect(0,0,width,height);graphics.drawImage(decoded,0,0,width,height,null);graphics.dispose();UUID id=UUID.randomUUID();String filename=id+".jpg";Path target=root.resolve(filename);ImageIO.write(clean,"JPEG",target.toFile());
  try{db.update("INSERT INTO "+(avatar?"avatar_assets":"cover_assets")+"(id,owner_id,file_name,width,height) VALUES(?,?,?,?,?)",id,users.profile(principal.getName()).id(),filename,width,height);}catch(RuntimeException e){Files.deleteIfExists(target);throw e;}
  return Map.of("id",id,"url",(avatar?"/media/avatars/":"/media/covers/")+filename,"width",width,"height",height);
 }
 @GetMapping({"/media/covers/{name}","/media/avatars/{name}"}) public ResponseEntity<Resource> cover(@PathVariable String name){
  if(!name.matches("[0-9a-fA-F-]{36}\\.jpg"))throw Problem.missing();Path path=root.resolve(name).normalize();if(!path.startsWith(root)||!Files.isRegularFile(path))throw Problem.missing();return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(30)).cachePublic()).body(new FileSystemResource(path));
 }
}
