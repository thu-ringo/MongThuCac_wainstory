# Lộ trình hoàn thiện khóa luận — hai sinh viên, năm tháng

> Kế hoạch ban đầu; một số hạng mục bên dưới đã có triển khai. Xem [FEATURES.md](FEATURES.md) cho trạng thái hiện tại, không suy ra chức năng còn thiếu chỉ từ backlog lịch sử.

Mã hiện tại cung cấp luồng nghiệp vụ xuyên suốt chạy cục bộ, đã bổ sung OTP SMTP, OpenAI adapter, tìm kiếm ngữ nghĩa và tracking có đồng ý. OpenAI/Gmail thật được để kiểm tra sau theo yêu cầu của nhóm. Các mốc dưới đây là công việc tiếp theo để nâng lên một sản phẩm có thể đánh giá vận hành; không coi tất cả là đã hoàn thành.

| Giai đoạn | Kết quả cần có | Phân công gợi ý |
| --- | --- | --- |
| Tháng 1 | Rà soát đặc tả với GVHD; schema và API; UX responsive; chốt tiêu chí đo và tập dữ liệu hợp lệ | SV1 frontend/UX; SV2 backend/dữ liệu; cùng review nghiệp vụ |
| Tháng 2 | Hoàn thiện tác giả/biên tập, sửa metadata/bìa, lịch phát hành, yêu cầu sửa có thông báo, báo cáo vi phạm | SV1 studio/reader; SV2 publishing/moderation |
| Tháng 3 | PostgreSQL bắt buộc cho môi trường tích hợp; Redis session nếu scale nhiều instance; object storage; xác minh email và khôi phục mật khẩu | SV1 flows tài khoản/storage UI; SV2 hạ tầng/quyền/API |
| Tháng 4 | Cổng thanh toán sandbox thực; webhook xác thực, tra soát, đơn hết hạn, hoàn tiền; search pg_trgm/full-text; có thể thêm ngữ nghĩa khi baseline ổn | SV1 tích hợp/UX; SV2 ledger/payment/search; cùng kiểm thử lỗi |
| Tháng 5 | CI, security/rate-limit, đo tải và tối ưu, backup/restore, monitoring, UAT, tài liệu kiến trúc và kịch bản bảo vệ | Cả hai, đổi vai review chéo |

## Backlog ưu tiên

1. Duy trì suite PostgreSQL đã chạy thành công; bổ sung EXPLAIN và load test trên dataset lớn.
2. Hoàn tất kiểm tra Gmail SMTP thật; bổ sung quên/đổi mật khẩu, giới hạn bình luận và upload. OTP và giới hạn đăng nhập/đăng ký đã có.
3. Trang hồ sơ/tác giả công khai, sửa thông tin truyện và đổi bìa qua cùng pipeline crop; trạng thái đang viết/hoàn thành thực sự.
4. Payment adapter cho cổng được GVHD/nhóm chọn; chỉ bật giao dịch thật sau khi hoàn tất đối soát và vận hành. Xác định rõ cách thu phí nền tảng và trả doanh thu cho tác giả.
5. Phân trang keyset cho thư viện/lịch sử/comment và danh sách lớn; search index cho dữ liệu nhiều truyện. API đọc chương không trả toàn bộ truyện.
6. Đánh giá accessibility: keyboard focus, dialog focus trap, screen reader, độ tương phản, 3D cảm ứng trên điện thoại thật.
7. Công cụ quản trị nội dung, audit tra cứu, tác phẩm vi phạm và xử lý khiếu nại; không dùng AI làm quyết định duyệt duy nhất.
8. Tìm kiếm ngữ nghĩa/gợi ý là một module bổ sung có đánh giá chất lượng; không biến nó thành toàn bộ đề tài.

## Tiêu chí đánh giá nên chốt trước

- Quyền: 100% ca kiểm tra chương khóa không rò body; tài khoản khác không sửa bản nháp/ghi chú.
- Tài chính: invariant số dư không âm, một quyền/chương/người, callback lặp không cộng lặp, ledger cân bằng; kiểm tra trên PostgreSQL.
- Đồng bộ: không mất nội dung khi mạng chập chờn; xung đột được giải quyết minh bạch.
- Hiệu năng: xác định dataset, cấu hình máy, tỉ lệ endpoint, concurrent users, p50/p95/p99, throughput và error rate. Đặt mục tiêu sau baseline thay vì ghi số quảng cáo trước khi đo.
- Trải nghiệm: ít nhất một nhóm người dùng thử đọc/sáng tác trên mobile và desktop, ghi task completion và nhận xét.
- Khôi phục: backup và restore thành công cả database lẫn bìa, không chỉ có lệnh backup trên giấy.
