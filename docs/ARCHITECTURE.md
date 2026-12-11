# Kiến trúc triển khai Wain Story

Baseline database V17: [DB_CONTRACT.md](database/DB_CONTRACT.md), V1–V17, 43 bảng/299 trường/66 FK. Phần này mô tả kiến trúc; khi ghi chép cũ khác bản chốt, dùng tài liệu database mới.

## Quyết định

Chọn **modular monolith cho backend và Next.js cho frontend**. Với hai người trong năm tháng, tách microservices ngay sẽ làm tăng việc quản lý dịch vụ, giao dịch phân tán và vận hành, trong khi lợi ích chưa được chứng minh bằng đo tải. Các package miền và service rõ ràng cho phép tách dần sau này khi một miền thực sự cần mở rộng độc lập.

```text
Trình duyệt desktop/mobile
  └─ Next.js: trang public render server, giao diện tương tác client
       ├─ /api/*, /media/* → reverse proxy → Spring Boot
       │    ├─ identity: tài khoản/session/quyền
       │    ├─ catalog: metadata/danh sách/quyền đọc
       │    ├─ publishing: bản nháp/kiểm duyệt/bản xuất bản
       │    ├─ reading: ghi chú/tiến độ/bình luận
       │    └─ wallet: đơn nạp/sổ giao dịch/quyền mở khóa
       └─ public/covers: bìa SVG mẫu
                Spring Boot → JDBC/Flyway → PostgreSQL hoặc H2 local
                            → thư mục lưu bìa đã chuẩn hóa
```

Một origin giúp cookie session và CSRF đơn giản hơn. Backend mặc định chỉ bind loopback; khi triển khai phải đặt phía sau ingress/reverse proxy. Không dùng CORS mở toàn bộ.

## Dữ liệu text lớn

- Mỗi chương là một thực thể riêng; không gom toàn bộ truyện thành một JSON khổng lồ hoặc một hàng duy nhất.
- `chapters` giữ metadata, quyền đọc, con trỏ revision và bản nháp có số phiên bản.
- `chapter_revisions` giữ bản xuất bản bất biến: HTML đã làm sạch, các block text, số ký tự và SHA-256. Bản nháp không ghi đè nội dung đã xuất bản.
- Database dùng TEXT cho nội dung; UTF-8 tiếng Việt vài nghìn hoặc vài chục nghìn chữ/chương không cần chuyển sang ảnh, PDF hay GridFS. Chi phí thực tế phụ thuộc cả revision, index và backup.
- Bản này giới hạn mỗi chương 100.000 Unicode code point và HTML đầu vào 1.000.000 đơn vị UTF-16 (Java String.length), không phải chính xác 1 MB. Có thể điều chỉnh sau khi đo UX và tải; frontend vẫn chỉ lấy chương đang mở.
- Danh sách truyện không trả body chương. Trước khi truy vấn body, backend kiểm tra trạng thái xuất bản, người dùng, chính sách free/xu và entitlement.
- Tìm kiếm dùng `search_text` đã chuẩn hóa không dấu; lọc và LIMIT/OFFSET thực hiện tại database. LIKE chứa từ vẫn có thể quét dữ liệu; corpus lớn cần PostgreSQL pg_trgm/full-text, keyset pagination và đo EXPLAIN. Không tuyên bố B-tree giải quyết LIKE '%từ%'.

## Ví và giao dịch

`topup_orders` chụp gói nạp tại thời điểm tạo. Callback mock phải khớp chữ ký HMAC và số tiền của đơn. Callback khóa hàng đơn và hàng ví; đơn thành công rồi được trả lại kết quả cũ. `reference_key` unique bảo vệ sổ giao dịch khỏi ghi lặp.

Mở chương chạy trong **một transaction database**: khóa ví → kiểm tra entitlement có sẵn → khóa dữ liệu chương → xác nhận giá → trừ xu → ghi ledger → thêm entitlement. `(user_id,chapter_id)` là unique. Không tách trừ tiền và cấp quyền thành hai HTTP request độc lập.

Mỗi giao dịch có hai `ledger_entries` đối dấu, tổng bằng 0. Sổ xu tách với sổ thu nhập VNĐ tác giả 70/30 và luồng rút/duyệt/đối soát thủ công ở V16. DEMO/LIVE không gộp; kiểm chứng ngân hàng thật, hoàn tiền và chargeback chưa hoàn thiện.

## Đồng bộ, quyền và chống xung đột

- Session phía server, HttpOnly, SameSite=Lax; request thay đổi dữ liệu phải có CSRF. BCrypt lưu hash mật khẩu.
- Mọi thành viên được sáng tác; quyền sở hữu kiểm tra tại service, không tin nút ẩn ở frontend.
- Bản nháp và tiến độ đọc có version; bản nháp cũ trả 412, tiến độ xung đột trả 409. Không âm thầm ghi đè thiết bị khác.
- Ghi chú gắn revision và anchor `blockId/start/end/quote`, server kiểm tra chính xác quote để tránh gắn sai đoạn. Offset dùng UTF-16 nhất quán DOM/Java.
- IndexedDB tách dữ liệu theo user; ghi chú có mutationId để gửi lại an toàn. Bản nháp chưa lưu có bản dự phòng để khôi phục. Đăng xuất cảnh báo dữ liệu chưa đồng bộ trước khi xóa local.
- Nội dung Tiptap đi qua allowlist Jsoup ở server. Bình luận hiển thị text; bìa upload chỉ nhận JPEG/PNG theo nội dung giải mã, chuẩn hóa và bỏ metadata.
- Chương sau ba phần đầu được chặn từ API, kể cả truy cập URL trực tiếp. Việc đã nhận text hợp lệ không thể được ngăn chụp màn hình/sao chép tuyệt đối bằng một website.

## 3D và responsive

3D chỉ nằm ở khâu khám phá bìa/giới thiệu, tải động phía client. Canvas render theo nhu cầu; không dùng 3D để hiển thị toàn bộ chương. Có 2D fallback và hỗ trợ giảm chuyển động. Nội dung đọc vẫn là DOM text để chọn chữ, phóng to và đọc trên mobile.

Lưới bìa và các vùng bố cục thay đổi theo chiều rộng; ảnh có kích thước cố định 9:16, lazy-load phần dưới. Font phục vụ cục bộ. Nên đo Core Web Vitals trên điện thoại thật bên cạnh kiểm tra kích thước trình duyệt.

## Mở rộng sau khi có số đo

1. Chuyển profile PostgreSQL, kiểm thử đồng thời trên đúng database.
2. Đưa bìa vào object storage, CDN cho tài nguyên public; không cache body chương trả phí công khai.
3. Bổ sung Redis session khi có nhiều instance backend. Cache metadata và entitlement phải có invalidation rõ ràng.
4. Worker + transactional outbox cho email, indexing và báo cáo. Luồng tiền/entitlement vẫn nhất quán trong database.
5. Tách search/recommendation trước khi cân nhắc tách wallet; chỉ tách khi đo được nút thắt và có năng lực vận hành.

Các bước 2–5 là phương án kiến trúc tiếp theo, chưa được tích hợp trong mã hiện tại.

## Bổ sung vận hành và tài chính V19

Frontend hiện nằm trong frontend/, cùng cấp backend/. V19 thêm phân quyền tài chính độc lập với ADMIN, nâng tổng lên 44 bảng/303 trường/68 FK; xem [EVOLUTION_V19.md](database/EVOLUTION_V19.md). Profile production và mẫu triển khai, phạm vi đo tải và các điều kiện còn phải hoàn tất trước khi vận hành tiền thật ở [PRODUCTION.md](PRODUCTION.md).
