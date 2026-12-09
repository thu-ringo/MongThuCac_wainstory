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
