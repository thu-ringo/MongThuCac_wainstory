# Wain Story — trạng thái nghiệm thu

Cập nhật ngày 11/12/2026. “Đã kiểm thử” dưới đây là kiểm thử tự động và triển khai HTTPS/DB tách biệt trên máy phát triển; không đồng nghĩa đã mở dịch vụ công khai hoặc đã chuyển tiền thật.

| Nhóm | Đã triển khai | Điều kiện vận hành còn lại |
| --- | --- | --- |
| Vòng đời tài khoản | Quên/reset/đổi mật khẩu, thu hồi phiên/thiết bị, epoch bảo mật, TOTP và recovery code, outbox mã hóa và retry | Cấu hình SMTP sản xuất và nghiệm thu nhận thư thật; quy trình hỗ trợ khi mất cả yếu tố xác thực và mã khôi phục |
| Tài chính | Tỷ giá 1 xu=1.000đ; 70/30 snapshot; lô xu, giữ tiền, đối soát, hoàn tiền và bút toán bù/công nợ; MFA gắn số tiền/người nhận/phiên; chứng từ riêng; hai nhân sự độc lập cho đối soát nạp | Đăng ký SePay/ngân hàng, kiểm thử giao dịch thật có kiểm soát; xác minh chính chủ ngân hàng hiện là nghiệp vụ thủ công; chưa tích hợp chi hộ tự động |
| Nội dung | Viết/sửa/gửi duyệt, highlight và feedback, bản sửa bất biến, lịch đăng chỉ sau duyệt, tập truyện; nội dung text theo chương/revision | UAT nội dung thực, vận hành tiếp nhận khiếu nại; ảnh trong nội dung chương và diễn đàn cộng đồng chưa thuộc đợt này |
| Tương tác | Bình luận có phân trang, phản hồi/thích/xóa; báo cáo có snapshot/căn cứ/xử lý; ticket có phản hồi/phân công/SLA; thông báo tài chính và nghiệp vụ | Chính sách nhân sự trực hỗ trợ, thời hạn xử lý thực tế và nơi nhận cảnh báo ngoài ứng dụng |
| Thu nhập | Trang tác giả: khả dụng/giữ/đã trả/cần thu hồi; số liệu lượt mở và chi tiết chia 70/30 | Chính sách kế toán/thuế và chứng từ pháp lý theo mô hình kinh doanh thực cần được chủ hệ thống chốt riêng |
| Vận hành | PostgreSQL17/Flyway V24, image frontend/backend, HTTPS proxy, secure/HttpOnly cookie, rate limit, backup age và restore drill, Prometheus/rules | Domain/hosting/TLS công khai, backup offsite/retention, gửi cảnh báo ra người trực, giám sát dài hạn, rà soát an ninh trước khi nhận tiền thật |
| AI/OAuth | Adapter AI và consent hiện có; giao diện đăng nhập xã hội giữ theo yêu cầu | Chưa có OAuth provider cấu hình; không gọi OpenAI trả phí trong đợt này |
| Giảm sao chép | Kiểm tra quyền chương, watermark/no-store, chặn copy/in thông thường, giới hạn đọc hàng loạt | Không thể cấm screenshot/OCR tuyệt đối trên trình duyệt |

## Bằng chứng đã đạt

- Maven package: **159 kiểm thử, 0 lỗi, 0 bỏ qua**, gồm H2 và toàn bộ 60 kiểm thử PostgreSQL qua Testcontainers.
- Sau rà soát ẩn truyện trực tiếp, bổ sung kiểm thử H2/PostgreSQL và chạy **20 kiểm thử hồi quy**, không lỗi.
- Next.js build thành công; các trang bảo mật, bình luận, hỗ trợ, báo cáo và thu nhập đã đi qua trình duyệt HTTPS với cookie Secure/HttpOnly.
- Kiểm tra MFA đăng ký, dùng recovery code và xác nhận ngân hàng bằng quyền giao dịch dùng một lần; lần dùng lại bị từ chối.
- Bài đo 100 tài khoản đăng nhập, 1.000 truyện/20.000 chương: 3.325 thao tác đọc/ghi trong 30,81 giây, p95 399 ms, p99 922 ms, không lỗi. Thao tác ghi tiến độ bao gồm bước CSRF. Đây là HTTP virtual users, không phải 100 trình duyệt 3D; không suy ra khả năng hosting công khai từ kết quả local.
- Backup mã hóa gồm DB/media, hash và manifest; phục hồi vào DB mới, kiểm tra đủ 24 migrations và ledger cân bằng. Bản thử dùng dữ liệu giả.

Các báo cáo JSON được lưu trong `docs/validation/security-release/`; khóa, mật khẩu, cookie và tài khoản giả không xuất vào báo cáo công khai. Xem [SECURITY_AND_COMMUNITY.md](SECURITY_AND_COMMUNITY.md), [PRODUCTION.md](PRODUCTION.md) và [cấu trúc V24](database/CURRENT_SCHEMA_V24.md).

## Giới hạn cần biết

Session và bộ đếm rate limit hiện gắn một instance API; scale nhiều replica cần shared session/limiter và kiểm thử lại. Các hạn mức hiện tại là cấu hình triển khai ban đầu, cần quan sát và điều chỉnh theo người dùng thật. Một lượt mua chương đã hoàn bị chặn mua lại tự động để không tái sử dụng entitlement/lịch sử doanh thu; hỗ trợ cần kiểm tra trường hợp này. Khoản nạp thừa/thiếu giữ tra soát, không tự cộng một số xu suy đoán. Không tự chuyển khoản lại khi kết quả lần trước chưa rõ.
