# Wain Story: triển khai và khả năng chịu tải

## Kiến trúc đang có

```text
Trình duyệt → HTTPS reverse proxy
                    ├─ frontend: Next.js / React
                    └─ backend: Spring Boot REST, modular monolith
                              ├─ identity, catalog, publishing, reading, wallet
                              └─ PostgreSQL + Flyway
```

`frontend/` và `backend/` cùng cấp. `web/` trước đây là tên thư mục giao diện, không phải một dịch vụ thứ ba. Đã đổi đường dẫn trong launcher, đóng gói, gitignore và tài liệu. Lệnh `start.cmd` không thay đổi. Session hiện nằm trong một backend; chưa chạy nhiều replica API tùy ý. Khởi động lại backend sẽ yêu cầu đăng nhập lại.

Kiến trúc này có thể phục vụ mục tiêu 100 người đang truy cập; số người đang mở tab khác số request đang thực hiện cùng lúc. Ví dụ 100 người mỗi 10 giây gửi một request tương ứng khoảng 10 request/giây. Không suy ra mức tải thực tế hoặc cấu hình máy chỉ từ số tài khoản.

Máy staging khởi điểm để đo: 4 vCPU, 8 GB RAM, SSD; PostgreSQL và ứng dụng cùng một vùng mạng. Đây là cấu hình thử nghiệm đề xuất, chưa phải kết quả benchmark hoặc cam kết hosting. Theo dõi CPU, RAM, DB connections, query chậm, p95, tỷ lệ lỗi và dung lượng text/backup trước khi chọn cấu hình thật.

## Tăng cường đã có trong mã

- Profile `production`: PostgreSQL, Secure cookie, session 30 phút, graceful shutdown, pool DB tối đa 20 kết nối và chờ kết nối có giới hạn. 100 người không cần 100 kết nối DB thường trực.
- `ProductionGuard` từ chối H2, demo, mock money, khóa OTP mặc định, SMTP local, cấu hình chi trả thiếu khóa/người phụ trách hoặc không tách người duyệt và người thực hiện chi. Lỗi chỉ ghi tên cấu hình thiếu, không in bí mật.
- API trả `Cache-Control: no-store, private`; nội dung trả phí và hồ sơ/ví không được cache chung.
- ADMIN không mặc nhiên có quyền tài chính. `finance_permissions` lưu VIEW, VERIFY_BANK, APPROVE, EXECUTE, RECONCILE. Mỗi request kiểm tra lại quyền trong DB; thu hồi quyền không phải chờ đăng nhập lại.
- `FINANCE_OWNER_EMAIL` phải là tài khoản ADMIN hiện có; chỉ tài khoản này cấp/thu hồi quyền ở Quản trị → Vai trò & Phân quyền. Người phụ trách là cấu hình vận hành, không được quản trị thường tự nâng quyền qua API. Người phụ trách có toàn bộ quyền tài chính nhưng vẫn chịu kiểm tra không tự xử lý tiền của mình và tách người duyệt/người chi trong production.
- Thu nhập tác giả tách xu nạp để đọc. Giữ tiền, idempotency, khóa hàng, ngân hàng mã hóa, chứng từ riêng, sổ cái và đối soát đã có; các test đồng thời không phải kiểm chứng chuyển khoản ngân hàng thật.
- Chương trả phí có ngăn copy/cut/menu chuột phải/kéo chọn thông thường, ẩn nội dung khi in và watermark tên công khai. Không dùng email hay số ngân hàng làm watermark. Đây là biện pháp giảm sao chép; không thể cấm screenshot, OCR hoặc lấy text bằng công cụ phát triển một cách tuyệt đối trên website.

## Chạy thử triển khai

Tệp Docker/Compose là mẫu triển khai, cần kiểm chứng trên máy Docker/Linux staging. Không tuyên bố đã deploy thành công nếu chưa chạy image và TLS thật.

1. Cài Docker Engine và Compose trên máy staging, trỏ DNS tên miền tới máy đó; mở 80/443.
2. Sao chép `.env.production.example` thành `.env.production`, điền bí mật riêng tại server. Không đưa file thật vào Git hay chat. Sinh khóa ngẫu nhiên mạnh; không dùng chuỗi ví dụ/test. Giữ `PAYMENT_MODE=DISABLED`, `PAYOUT_MODE=DISABLED` đến khi qua nghiệm thu ngân hàng.
3. Kiểm tra và chạy:

```sh
docker compose --env-file .env.production -f compose.production.yml config --quiet
docker compose --env-file .env.production -f compose.production.yml up --build -d
docker compose --env-file .env.production -f compose.production.yml ps
```

Không public cổng DB hoặc API. Caddy cấp TLS cho tên miền; media lưu ở volume, PostgreSQL ở volume riêng. Giới hạn body 6 MB. Tuyệt đối không dùng `docker compose down -v` với dữ liệu cần giữ.

Tài khoản ADMIN đầu tiên phải được tạo theo quy trình vận hành riêng với mật khẩu mạnh rồi chỉ nâng đúng tài khoản đã xác minh trong PostgreSQL. Không bật DemoSeeder/TestAdminBootstrap trên production. Cấu hình người phụ trách bằng FINANCE_OWNER_EMAIL và khởi động lại API; quản trị khác được cấp từng quyền trên giao diện.

## Kiểm thử 100 luồng

Kết quả local sau tối ưu truy vấn xếp hạng: **4.501 request / 30,57 giây, 100 virtual users, 147,2 request/giây, p50 53 ms, p95 465 ms, p99 1.137 ms, 0 lỗi**. Corpus H2 file riêng gồm 1.000 truyện/20.000 chương, khoảng 13.350 ký tự tiếng Việt/chương; API JVM giới hạn heap 1.536 MB. Xem [JSON kết quả](validation/load-read-100-h2.json). Không chạy build đồng thời trong lần đo cuối. Không coi đây là benchmark PostgreSQL, mạng Internet, browser render hoặc giao dịch ghi tiền. Fixture nặng đã được xóa sau đo, giữ script sinh lại và báo cáo.

`scripts/load-read.mjs` chỉ GET danh sách/tìm kiếm/xếp hạng/chi tiết/mục lục/nội dung chương đầu, không gọi email, AI hoặc tiền thật. Mặc định 100 virtual users, 30 giây, mỗi người nghỉ 500 ms giữa request; ngưỡng p95 2.000 ms và không có lỗi. Có timeout 10 giây, số lỗi và kết quả theo từng endpoint. Không tải hệ thống của bên khác khi chưa được cho phép.

Tạo fixture H2 độc lập, 1.000 truyện × 20 chương, nội dung tiếng Việt tổng hợp. JDK 21+ và H2 jar do Maven tải:

```powershell
# Từ thư mục gốc. Thay phiên bản jar theo dependency đã cài.
java --class-path .cache/m2/com/h2database/h2/2.3.232/h2-2.3.232.jar scripts/SeedLoadFixture.java
# Khởi động jar trên 8091, trỏ datasource tới .cache/capacity/fixture,
# app.demo=false, spring.flyway.enabled=false (chỉ fixture đã tạo schema), AI/payment/payout disabled.
$env:API_BASE_URL='http://127.0.0.1:8091/api/v1'
$env:LOAD_USERS='100'
$env:LOAD_SECONDS='30'
$env:LOAD_DATABASE_LABEL='H2 isolated; 1000 stories; 20000 chapters'
node scripts/load-read.mjs
```

SeedLoadFixture từ chối database fixture đã tồn tại; không truyền được JDBC URL database thật. Không tắt Flyway trên ứng dụng thật. Sau probe cần dừng đúng tiến trình kiểm thử. Với PostgreSQL staging dùng cùng probe và corpus tương đương, đồng thời đo cả các luồng login/đọc trả phí/lưu tiến độ/tự lưu chương/nạp webhook; kiểm thử UI mobile và mạng thật là một lớp khác.

## Điều kiện còn phải hoàn tất trước khi nhận tiền thật

- Tích hợp và nghiệm thu SePay thật: tài khoản nhận, webhook, số tiền lệch, callback lặp, giao dịch đến muộn, sai nội dung và đối soát tiền về ngân hàng.
- Chi trả hiện là quản trị chuyển khoản thủ công và lưu chứng từ. Chưa có hợp đồng/API chi hộ để tự chuyển tiền sau duyệt. Không tự biến nút xác nhận thành bằng chứng ngân hàng đã chuyển.
- MFA và xác thực giao dịch theo số tiền/người nhận đã có và được kiểm thử. Trước mở thật phải bật MFA cho nhân sự tài chính, lưu recovery code riêng và nghiệm thu quy trình cấp/thu hồi quyền.
- Đã có hoàn phần xu chưa chi và reversal doanh thu/khoản cần thu hồi bằng bút toán bù. Chốt chính sách hoàn thực tế và quy trình xử lý khoản thừa/thiếu; chưa có tích hợp chargeback mạng thẻ.
- Sao lưu PostgreSQL và media mã hóa ngoài máy, giữ khóa giải mã riêng, lên lịch và diễn tập restore. Kiểm tra recovery trước khi nhận dữ liệu thật.
- Prometheus và 5 alert rules đã chạy local; cấu hình nơi nhận cảnh báo và backup offsite. Rate limit API đã có cho một instance; kiểm thử ingress/xâm nhập và dependency trên hạ tầng thật. Log phải loại mật khẩu, OTP, key, số ngân hàng đầy đủ và nội dung chương.
- PostgreSQL local đã có probe 100 tài khoản đọc/ghi và test tranh chấp tài chính. Đo lại trên đúng máy/domain deploy và nghiệm thu kết nối ngân hàng thật; kết quả local không cam kết hosting.
- OAuth cần tài khoản/cấu hình từng nhà cung cấp. SMTP/OpenAI cần quyền và ngân sách thực; không dùng cấu hình giả để báo chức năng đã chạy thật.

Tài liệu tham chiếu: [Spring Boot 3.5 properties](https://docs.spring.io/spring-boot/3.5/appendix/application-properties/), [OWASP Transaction Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html).


Bổ sung 11/12/2026: [bảo mật và nghiệp vụ V20–V24](SECURITY_AND_COMMUNITY.md), [trạng thái nghiệm thu](RELEASE-READINESS.md). Đã có quên/đổi mật khẩu, quản lý phiên, MFA tài chính, hoàn/đối soát, phản hồi ticket, báo cáo nội dung, lịch công bố/tập và thu nhập tác giả. Các backlog cũ là lịch sử; dùng báo cáo nghiệm thu để xác định phần còn cần cấu hình thật.


## Kết quả PostgreSQL/HTTPS mới nhất

Bài đo có đăng nhập ngày 11/12/2026: 100 user HTTP, 1.000 truyện/20.000 chương, 3.325 thao tác đọc/ghi trong 30,81 giây, p95 399 ms, p99 922 ms, 0 lỗi. TLS được kiểm tra bằng CA thử riêng; không tắt kiểm tra chứng chỉ trong bài đo tải. Cookie phiên Secure/HttpOnly đã qua trình duyệt. Đây không phải chứng chỉ domain công khai hoặc 100 trình duyệt render 3D.

Nguồn: [authenticated-load.json](validation/security-release/authenticated-load.json). Script `scripts/load-authenticated.mjs` chỉ cho loopback + `LOAD_DISPOSABLE=true`, cần file tài khoản giả cục bộ và `NODE_EXTRA_CA_CERTS` trỏ CA thử. Không ghi mật khẩu/cookie vào báo cáo. Bộ 159 test gồm 60 test PostgreSQL; backup mã hóa đã phục hồi V24 trên DB mới.

Bật backup/monitoring sau khi cấu hình `.env.production`:

```sh
docker compose --env-file .env.production -f compose.production.yml --profile operations up --build -d
```

`BACKUP_AGE_RECIPIENT` là public recipient; private key để ở nơi ngoại tuyến. Chạy restore với `compose.restore.yml`, `RESTORE_DB` bắt đầu `wain_restore_`, tên archive hợp lệ và private key mount chỉ đọc. Script từ chối DB đã tồn tại. Bản sao lưu trong volume cùng máy chưa phải offsite; phải cấu hình lưu bản sao độc lập và retention trước khi mở thật.
