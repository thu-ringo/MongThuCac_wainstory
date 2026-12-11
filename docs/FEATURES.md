# Trạng thái chức năng — Wain Story

Cập nhật 10/12/2026. Bản chạy cục bộ phục vụ khóa luận, chưa phải dịch vụ vận hành công khai. Khi khác biệt, trạng thái này thay thế các ghi chép cũ.

## Điều chỉnh giao diện mới nhất

- Đã bỏ công cụ AI và ghi chú cá nhân khỏi trang đọc theo yêu cầu. API/dữ liệu ghi chú cũ còn được giữ để tương thích; phản hồi highlight khi duyệt bản thảo vẫn là chức năng riêng.
- Bình luận tự giãn khi nhập/xóa, không có tay nắm resize; hai dòng mô tả banner dùng chung kiểu chữ và khoảng cách.

## Đã có

- Thu nhập tác giả theo mua chương 70/30, journal VNĐ, nguồn xu DEMO/LIVE; rút tối thiểu 50 xu = 50.000đ, ngân hàng mã hóa, xác thực lại, duyệt/chi thủ công/chứng từ/đối soát và xử lý thất bại. Local DEMO, chưa chi ngân hàng thật. Chi tiết [WITHDRAWALS.md](WITHDRAWALS.md).

- Trang chủ gộp Khám phá, tìm/lọc/sắp xếp, grid/list, phân trang giữa; banner và kệ chuyển 3 giây, tôn trọng reduced motion/hover/focus/tab ẩn; xếp hạng tuần/tháng/tất cả lấy dữ liệu.
- Đăng ký OTP email, session HttpOnly, CSRF, BCrypt, giới hạn thử đăng nhập/OTP.
- Hộp thoại hồ sơ, avatar/crop, ID duy nhất/cooldown 7 ngày, sở thích/cá nhân hóa; thư viện, yêu thích, tiến độ, thông báo, hỗ trợ.
- Bìa CSS 3D hai trục/mở giới thiệu/fullscreen; đọc chương 2D, font/nền/cỡ chữ/chiều rộng; highlight/ghi chú riêng và hàng đợi ghi chú offline.
- Bình luận dùng chung ở chi tiết truyện và trình đọc: ô nhập dài, gửi cùng hàng, tổng số từ database, không chặn bộ đếm ở 50 dòng hiển thị.
- Phòng viết ba cột: tác phẩm/chương, trình soạn thảo, cài đặt. Tiptap, tự lưu 1,8 giây, dự phòng IndexedDB, xem trước/fullscreen, đếm từ/ký tự; tab thông tin/nhân vật/bìa/cài đặt.
- Crop bìa 9:16, backend kiểm tra/chuẩn hóa JPEG 720×1280; avatar dùng pipeline vuông riêng.
- Gửi duyệt → snapshot → nhận xét/highlight theo đoạn → yêu cầu sửa → trả lời/sửa/gửi lại → duyệt/công bố; giữ lịch sử và bản công khai cũ.
- Quản trị nội dung/người dùng/thể loại/thẻ/vai trò/giao dịch/báo cáo/cài đặt. ADMIN không vào phòng sáng tác, không có thống kê quản trị trên menu đọc.
- Ví, sổ cái, nạp MOCK, mở chương 1–2 xu, idempotency/khóa giao dịch; 10.000 VND = 10 xu.
- Adapter SePay/QR/đơn/webhook xác thực, kiểm tra tài khoản/mã/số tiền/hạn, chống lặp; ngoại lệ cần xử lý, không tự hoàn tiền.
- AI Responses/embeddings, consent, hạn mức và quyền nội dung; từ khóa không phụ thuộc AI.
- Tracking có đồng ý, thời gian đọc/cá nhân hóa; ba không gian ambient tổng hợp Web Audio, không phải kho MP3 thương mại.

## Cần cấu hình/kiểm chứng ngoài

| Tích hợp | Trạng thái |
| --- | --- |
| Gmail | Có luồng OTP; máy mới mặc định SMTP local, nhập App Password riêng để gửi thật. |
| OpenAI | Có adapter/test giả lập; chưa gọi trả phí để xác minh trong lần bàn giao. Cần key/model/quyền API. |
| SePay | Có mã/test giả lập; chưa kiểm chứng tài khoản ngân hàng thật, giữ MOCK. |
| PostgreSQL | Có profile/Compose/Flyway/Testcontainers; cần Docker/cấu hình để chạy. H2 không thay thế đánh giá PostgreSQL. |

## Chưa hoàn thiện

- OAuth Google/Facebook/Apple; nút giao diện chưa đăng nhập thật.
- Lịch tự công bố, phân tập/quyển theo mẫu mới, ảnh minh họa trong nội dung chương, feed cộng đồng và báo cáo vi phạm đầy đủ.
- Quy trình quên/đổi mật khẩu qua email hoàn chỉnh; thích/trả lời/đính ảnh bình luận.
- Kiểm chứng chi trả với ngân hàng thật, hoàn tiền/reversal sau chi, MFA; Redis/session phân tán, CDN/object storage/monitoring và đo tải staging. RBAC tài chính riêng đã bổ sung ở V19.
- Corpus truyện được cấp quyền đủ lớn. Embeddings hiện cosine scan tối đa 100 truyện công bố, chưa ANN quy mô lớn.
- Bình luận hiện trả 50 dòng mới nhất kèm tổng; chưa phân trang để đọc các bình luận cũ.

## Kiểm chứng của mốc bàn giao

- Next.js production build đạt.
- CoreIntegrationTest: 11 ca, 0 lỗi/0 thất bại; trường hợp 53 bình luận trả tổng 53 và 50 dòng mới nhất.
- Edge desktop/mobile: Trang chủ/tìm/lọc/chuyển banner, trang tài khoản/menu/hồ sơ; phòng viết/tự lưu lên API rồi khôi phục tiêu đề thử/xem trước/fullscreen; ô bình luận. Không tràn ngang ở 390px.
- Test PostgreSQL/provider khác có trong source; kết quả lịch sử ở VALIDATION.md. Không tuyên bố đã chạy lại toàn bộ suite trong mốc giao diện này.

Ảnh `screenshots/` minh họa giao diện/dữ liệu demo, không phải lượng người dùng hoặc doanh thu thực.


Bổ sung 11/12/2026: [bảo mật và nghiệp vụ V20–V24](SECURITY_AND_COMMUNITY.md), [trạng thái nghiệm thu](RELEASE-READINESS.md). Đã có quên/đổi mật khẩu, quản lý phiên, MFA tài chính, hoàn/đối soát, phản hồi ticket, báo cáo nội dung, lịch công bố/tập và thu nhập tác giả. Các backlog cũ là lịch sử; dùng báo cáo nghiệm thu để xác định phần còn cần cấu hình thật.
