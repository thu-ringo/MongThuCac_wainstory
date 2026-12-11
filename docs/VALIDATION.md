# Kết quả kiểm tra — 08/12/2026

> Bàn giao 09/12/2026: Next.js build đạt; CoreIntegrationTest chạy lại **11 ca, không lỗi/không thất bại**, gồm tổng 53 bình luận với danh sách trả 50 dòng. Edge desktop/mobile đã kiểm tra Trang chủ hợp nhất, tài khoản, phòng viết/tự lưu/xem trước/fullscreen và bình luận. Các bảng dưới là kết quả lịch sử, không phải toàn bộ đã chạy lại cùng lần này. Xem [FEATURES.md](FEATURES.md). Không gọi OpenAI trả phí hoặc chuyển tiền thật trong lần bàn giao.

## Build và kiểm thử tự động

Môi trường: Windows, Node.js 22.16, JDK 22.0.2 (target Java 21), Spring Boot 3.5.13, Next.js 16.5.1. PostgreSQL 17.11 được chạy trong container Testcontainers tạm, không dùng database bên ngoài của người dùng.

| Nhóm | Database/dịch vụ | Chạy | Lỗi/bỏ qua |
| --- | --- | ---: | ---: |
| CoreIntegrationTest | H2 PostgreSQL mode | 10 | 0 |
| ExtendedIntegrationTest | H2, SMTP mock | 11 | 0 |
| AiProviderIntegrationTest | H2, OpenAI HTTP giả lập cục bộ | 3 | 0 |
| PostgresIntegrationTest | PostgreSQL 17.11 | 10 | 0 |
| PostgresExtendedIntegrationTest | PostgreSQL 17.11, SMTP mock | 11 | 0 |
| Tổng thực thi | Bao gồm chạy lại cùng nghiệp vụ trên PostgreSQL | **45** | **0** |

Đã kiểm tra: quyền đọc trước khi lấy body; guest/chương tính xu; callback gửi lặp; 12 yêu cầu mở cùng chương; đồng thời mở hai chương khi thiếu xu; ledger cân bằng; kiểm duyệt và revision cũ; CSRF; anchor ghi chú/private; crop cover/avatar; tìm kiếm không dấu/phân trang; OTP chỉ tạo tài khoản sau xác thực, hash/expiry/5 lần sai/dùng một lần/rate-limit/SMTP lỗi; giới hạn đăng nhập; tracking cần đồng ý và quyền chương; xóa thống kê; hợp đồng Responses/embeddings, ranking/cache/failure; quyền sở hữu avatar; handle unique/7 ngày; profile version và cá nhân hóa theo sở thích khi chưa có tracking.

Frontend đã vượt TypeScript và `npm run build` với 11 route ứng dụng, gồm `/tai-khoan`, `/thong-ke`, `/studio`, `/vi-xu`, `/doc/[id]` và `/truyen/[slug]`. Frontend đã được định dạng bằng Prettier; backend đóng gói thành executable JAR.

Tái chạy từ `backend/`:

```powershell
$env:RUN_POSTGRES_TESTS='true' # Docker Desktop cần hoạt động
mvn -s ../.mvn/settings.xml -Dmaven.repo.local=../.cache/m2 test
```

Nếu không bật biến này, hai nhóm PostgreSQL được bỏ qua có chủ ý. Không được ghi nhận skipped là passed. Báo cáo XML/text được tạo ở `backend/target/surefire-reports`.

## Kiểm tra trực tiếp trên trình duyệt

- Xem bìa ảnh thật, mở/khép bìa 3D và trang giới thiệu.
- Khách truy cập chương 4 bị yêu cầu đăng nhập, không thấy body.
- Thành viên ví 0 xu không mở được chương giá 1 xu; nạp giả lập 10 xu, mở xong còn 9 và đọc lại không bị trừ.
- Bôi chọn đoạn văn, lưu ghi chú riêng, reload vẫn còn highlight và ghi chú.
- Đăng ký qua SMTP sink cục bộ: nhận email OTP, nhập mã, tài khoản được tạo và đăng nhập thành công.
- Hồ sơ: chọn avatar mẫu, sửa giới thiệu, chọn thể loại Kỳ ảo, lưu thành công; avatar header đổi, trang chủ hiển thị gợi ý cá nhân hóa.
- Nhạc: ban đầu tắt; sau nhấn phát chuyển trạng thái đang phát, đổi bản nhạc, mute và pause hoạt động, không có lỗi AudioContext trên console. Chưa đánh giá chất lượng âm thanh trên điện thoại/loa thật.
- Kiểm tra layout desktop và 390×844: document không rộng hơn viewport trên trang chủ/hồ sơ/trình đọc sau sửa. Font Lora và Be Vietnam Pro đã tải và hỗ trợ chuỗi chữ tiếng Việt kiểm tra. Chưa thay thế kiểm thử trên nhiều thiết bị vật lý.

## Đo tải thử cục bộ

`node scripts/smoke-load.mjs` gửi 120 GET request, concurrency 8, bốn endpoint public (catalog, tìm từ khóa, chi tiết truyện, nội dung phần đầu), database H2 file, sáu truyện mẫu, loopback trên cùng máy.

| Chỉ số | Kết quả quan sát |
| --- | ---: |
| Lỗi | 0/120 |
| Tổng thời gian | 0,456 giây |
| Throughput | 263 request/giây |
| p50 | 29,73 ms |
| p95 | 45,95 ms |
| p99 | 52,70 ms |

Đây là smoke load ngắn với dữ liệu nhỏ, **không phải** cam kết công suất production, số người dùng đồng thời hoặc benchmark PostgreSQL. Muốn đánh giá thực tế cần tập dữ liệu lớn hơn, thời lượng dài hơn, tỷ lệ đọc/ghi/AI, máy tải độc lập và đo tài nguyên database/server.

## Phần chủ động để kiểm tra sau

Theo yêu cầu của người dùng, chưa cấu hình hoặc gọi OpenAI thật và chưa gửi qua Gmail SMTP thật. Kiểm thử OpenAI/SMTP dùng dịch vụ giả lập và hộp thư cục bộ; không xem đây là xác nhận API key, quota hoặc khả năng gửi Gmail thực tế.

Chưa kiểm tra cổng thanh toán thật (hiện không có), tiền thật, chia doanh thu, backup/restore production, CDN, Redis multi-instance, full accessibility audit, tải lớn, độ chính xác tìm kiếm ngữ nghĩa trên corpus lớn hoặc đánh giá thính giác của nhạc.

## Mốc 10/12/2026 — thu nhập, rút tiền và giao diện

- CoreIntegrationTest: 11; SepayIntegrationTest: 6; WithdrawalIntegrationTest: 9; LiveEarningsIntegrationTest: 1. Tổng 27 kiểm thử H2: không lỗi/thất bại. Webhook chỉ giả lập, không chuyển ngân hàng thật, không gọi OpenAI trả phí.
- Next.js production build và TypeScript đạt. Route /rut-tien dùng API; /quan-tri/rut-tien dành cho ADMIN.
- Edge headless 1536×1000 và 390×844: thêm/xác minh/xem số ngân hàng, xóa số/mật khẩu khi đổi phiên, kiểm tra min/số dư, giữ/hủy rút, duyệt/bắt đầu chi/chưa rõ kết quả/tra soát thất bại và xác nhận đã trả có chứng từ. UI dùng API fixtures theo hợp đồng; backend được kiểm thử riêng bằng JUnit. Không gọi fixture là giao dịch ngân hàng thật.
- Đã kiểm tra menu không còn Đọc truyện, Bảng xếp hạng có active, trang tài khoản chỉ có một lớp nền, Từ khóa hot lọc theo hashtag; không có lỗi JavaScript hoặc tràn ngang trang ở 390px trong các ca đã chạy.
- Docker Linux engine đang tắt nên chưa chạy PostgresWithdrawalIntegrationTest. Source có Testcontainers để chạy khi RUN_POSTGRES_TESTS=true và Docker sẵn sàng. Không suy ra khả năng vận hành PostgreSQL từ H2.
- Sao lưu DB local đang tắt trước V16 tại .cache/db-backup/pre-v16/. Dữ liệu và khóa nằm ngoài Git. Local hiện PAYOUT_MODE=DEMO; chưa mở chi tiền thật.
- Điều khoản, hạn mức và triển khai hiện hành: WITHDRAWALS.md. Bản BA v1 09/12 là bản đề xuất trước quyết định min 50 xu, không phải báo cáo tất cả 58 bảng đã được tạo.
- Kiểm tra smoke chỉ đọc trên server local thật: tài khoản demo USER đăng nhập được; /author/earnings/summary trả DEMO, ready=true, min 50.000 và tỷ giá 1.000; USER vào /admin/finance nhận 403; đã đăng xuất phiên kiểm tra. Không tạo yêu cầu rút, không thay đổi ví.
- Menu quản trị trên điện thoại thu gọn sau nút Menu quản trị, đã kiểm tra mở/đóng; icon lửa Từ khóa hot hiển thị. Lệnh stop/start đã kiểm tra lại sau sửa cách parse timestamp trên PowerShell mới.

## Mốc 10/12/2026 — icon, họa tiết và hộp nhạc/AI

- Chuẩn hóa nét icon Lucide toàn trang; 8 icon thể loại dùng SVG cùng hệ thay cho ký tự/emoji. Giữ icon đồng xu vàng và nhận diện nhà cung cấp đăng nhập.
- Hai asset vector mới pavilion-flower.svg và pavilion-corner.svg có viewBox và khoảng đệm riêng; các góc panel dùng toàn bộ asset, không cắt từ ảnh khung lớn. Tiêu đề bản thảo bỏ cành cây và hai ký tự trang trí.
- Hai hộp nhạc/AI chung tối đa 350×490 px, cùng neo phía trên nút nhạc (bottom 80px); nút đóng 32×32 và tiêu đề căn giữa. Chiều cao tự giảm theo viewport.
- Production build/TypeScript đạt. Edge headless kiểm tra 8 icon, stroke chung, asset góc hoàn chỉnh, tiêu đề chương, vị trí/kích thước chung và màu nút đóng tại 1536×960, 390×844, 320×568. API dùng fixtures chỉ cho kiểm tra UI, không sửa dữ liệu hoặc gọi OpenAI/SMTP/thanh toán thật.

- Theo yêu cầu tiếp theo: hoàn tác nét/kích thước icon toàn cục, icon thể loại và biểu tượng hoa tiêu đề về phiên bản trước. Giữ sửa họa tiết nguyên vẹn, tiêu đề chương và vị trí hộp nhạc/AI.

## Mốc 10/12/2026 — tinh chỉnh form, tiêu đề và mép cuối trang

- Tiêu đề Viết truyện được căn giữa. Bảng xếp hạng dùng icon cùng hàng, cùng font/weight/size 42px với Viết truyện và giữ màu chữ cũ. Ba loại icon cúp/bút/sách dùng bộ vector riêng; sách tăng nhẹ kích thước. Các loại icon còn lại giữ nguyên.
- Ô nhập AI tự giãn khi gõ/dán, thu lại khi xóa, không còn tay nắm resize. Kiểm tra bằng API fixture, không gọi OpenAI thật.
- Dialog hồ sơ giữ viền ngoài overflow hidden, phần form cuộn bên trong không lộ thanh cuộn; header/nút đóng giữ hiển thị. Đã kiểm tra cuộn đến Lưu thay đổi, không ghi hồ sơ. Bỏ các dòng chú thích thừa người dùng chỉ ra.
- Khung đăng nhập/đăng ký giới hạn rộng 480px và cao theo viewport, thu khoảng cách/nút/ô nhập; màn hình thấp cuộn bên trong, giữ viền hoa. Không gửi OTP hoặc đăng nhập mạng xã hội trong kiểm tra.
- Dải nền sáng dưới footer trên trang ngắn do body::before cao hơn body: đã giới hạn lớp nền theo chiều cao tài liệu. Không che lỗi bằng overflow hidden trên toàn trang.
- Build production/TypeScript đạt. Edge headless: 1536×960, 1366×768, 390×844, 320×568 kiểm tra hai tab vừa viewport, cùng cỡ nút tab, không tràn ngang, footer kết thúc sát tài liệu tại /studio, /bang-xep-hang, /tai-khoan, /ho-tro. Kiểm tra hồ sơ/AI ở desktop và mobile với fixture; không có pageerror trong các ca đã chạy.

- Mốc trước khi đẩy front-end: build production/TypeScript đạt; kiểm tra Edge desktop/mobile hai mô tả banner khớp font/cỡ/style/line-height/căn lề và tọa độ, bình luận tự giãn/thu lại, không gửi bình luận. Hai công cụ AI/ghi chú cá nhân đã bỏ khỏi trang đọc; mục lục/cài đặt đọc vẫn mở/đóng bình thường.


## Mốc 10/12/2026 — hợp đồng PostgreSQL v1 / V17

- Chốt 43 bảng nghiệp vụ, 299 trường, 66 FK; Flyway schema history là bảng kỹ thuật thứ 44. V17 thêm FK ghép/ràng buộc và index, không seed truyện/tài khoản mẫu.
- PostgreSQL 17.12 chạy riêng cổng QA: migrate 17 bản và SQL tổng trên hai DB trống cho metadata giống nhau; Flyway validate cả hai đạt. SQL tổng cũng chạy bằng role owner không-superuser, đủ quyền tạo/sở hữu bảng.
- TEXT round-trip 300.000 ký tự/370.000 byte UTF8 trực tiếp qua JDBC, rollback dữ liệu thử; chặn sai chương của revision, sai truyện của tiến độ, role sai. SQL tổng dừng trên schema đã có bảng.
- Sửa DemoSeeder theo thứ tự Chapter → Revision → con trỏ công bố để khớp FK mới. 27 kiểm thử Core/SePay/Withdrawal/LiveEarnings và 5 DatabaseContractIntegrationTest đều đạt. Không đổi DB đang chạy của ứng dụng.
- 16 sơ đồ Mermaid render SVG, HTML tra cứu đủ 43 bảng/299 trường, đổi sơ đồ/phóng to và desktop/mobile đạt, không pageerror. Native installer/pgAdmin/psql chưa được chạy vì máy chưa cài bản hệ thống; SQL thực tế đã kiểm tra qua PostgreSQL/JDBC/Flyway. Không kiểm tra tải production hoặc giao dịch ngoài.
- Tài liệu và SQL: docs/database/index.html, database/01_schema.sql, scripts/init-postgres.ps1. SQL snapshot được kiểm tra bằng scripts/export-db-bootstrap.py --check.

## Wain Story: thư mục frontend, quyền tài chính và đo tải

- Đã chuyển web thành frontend, cùng cấp backend; cập nhật launcher, source packaging, gitignore, tài liệu và package metadata. Next.js production/standalone build đạt sau đổi thư mục.
- Maven package đầy đủ: 100 test được phát hiện, 68 chạy đạt, 32 skipped (các ca PostgreSQL yêu cầu bật môi trường); 0 failures/errors. Sau chỉnh quyền xem ngân hàng, chạy lại FinancePermissionIntegrationTest: 6/6 đạt. Không gọi OpenAI trả phí hoặc ngân hàng thật.
- SQL snapshot xuất lại V1–V19 và --check đạt. Kiểm chứng PostgreSQL V17 lịch sử không thay thế test PostgreSQL V19. Compose production config --no-interpolate --no-env-resolution --quiet đạt; Docker daemon chưa chạy nên chưa build/run container hay kiểm chứng TLS.
- API loopback H2 riêng: 1.000 truyện, 20.000 chương, khoảng 13.350 ký tự/chương; 100 virtual users, 30,57 giây, 4.501 request, 0 lỗi, p95 465 ms, 147,2 req/s. Chỉ GET, không kiểm chứng login/ghi/tiền thật/browser hoặc PostgreSQL. Xem docs/validation/load-read-100-h2.json và PRODUCTION.md.
- Đã dừng API test cổng 8091, xóa fixture H2 tổng hợp nặng, giữ script và báo cáo; website local đã mở lại trên 3000/8090 qua launcher mới. Có backup trước migration V19.
- Edge UI fixtures: luồng rút tiền desktop/mobile đạt; biểu mẫu phân quyền owner grant/VIEW tự kèm/ADMIN thường không cấp quyền đạt, không pageerror và không tràn ngang ở 390px. Các kiểm tra UI không thay đổi tài khoản hoặc tiền thật.
