# Bổ sung cấu trúc V20–V24

Cấu trúc đã chạy trên PostgreSQL thật: **64 bảng, 485 trường, 116 FK** (không tính Flyway). Nguồn chuẩn: `backend/src/main/resources/db/migration/`. SQL tổng `database/01_schema.sql` dành cho DB mới/trống đã xuất tới V24. Database đang dùng phải nâng bằng Flyway, không chạy lại SQL tổng.

| Migration | Nhóm thay đổi |
| --- | --- |
| V20 | Phiên đăng nhập có thu hồi, epoch bảo mật, reset mật khẩu, mail outbox mã hóa, TOTP/recovery code, xác nhận giao dịch có ràng buộc nội dung và phiên |
| V21 | Lô xu theo nguồn nạp, phân bổ xu khi mua chương, yêu cầu hoàn tiền, bút toán bù/đảo doanh thu, công nợ tác giả, mã chuyển khoản dùng chung chống trùng |
| V22 | Luồng phản hồi bình luận, lượt thích, thông báo nghiệp vụ, trao đổi ticket/SLA/phân công, báo cáo nội dung có ảnh chụp dữ liệu làm căn cứ |
| V23 | Tập truyện và lịch công bố gắn với bản sửa đã được duyệt, bộ đếm phiên bản cài đặt |
| V24 | Đề xuất đối soát cộng xu: chứng từ riêng, người đề xuất và người xác nhận độc lập, lịch sử quyết định; index tra cứu thu nhập |

Danh sách đủ trường và quan hệ: [CURRENT_SCHEMA_V24.md](CURRENT_SCHEMA_V24.md); bản máy đọc: [CURRENT_SCHEMA_V24.json](CURRENT_SCHEMA_V24.json). Các sơ đồ V17 vẫn là baseline lịch sử, không thay thế phần mở rộng này.

Các nguyên tắc giữ nguyên: người dùng có role USER hoặc ADMIN; quyền tác giả phát sinh từ sở hữu tác phẩm. Chương lưu TEXT và revision bất biến. 1 xu = 1.000đ, tác giả 70%/nền tảng 30% được chụp theo từng lượt mua. Tiền nạp của độc giả và thu nhập rút của tác giả là hai nguồn tách biệt. Thu nhập dùng số nguyên VNĐ để giữ chính xác phần 70% của chương 1 hoặc 2 xu.

Không sửa số dư để che một giao dịch hoàn: dùng bút toán bù có tham chiếu giao dịch gốc. Không xóa lịch sử đã trả tiền. Khoản chưa rõ kết quả chuyển ngân hàng phải chờ đối soát; không tự giải tỏa hoặc thử chuyển lại.
