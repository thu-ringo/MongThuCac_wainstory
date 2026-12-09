package vn.chamtrang.wallet;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/payments/sepay")
public class SepayController {
 private final SepayService service;public SepayController(SepayService service){this.service=service;}
 @PostMapping("/webhook") public Object receive(@RequestHeader(value="Authorization",required=false)String auth,@RequestBody SepayService.Webhook body){return service.receive(auth,body);}
}
