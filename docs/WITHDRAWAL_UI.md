# Trang rút thu nhập

Trang đã nối backend và lưu dữ liệu theo tài khoản. Xem [đặc tả triển khai, cấu hình và API](WITHDRAWALS.md).

- Tác giả: `/rut-tien`.
- Quản trị: `/quan-tri/rut-tien`.
- `/rut-tien?preview=1` chỉ là bản phác thảo giao diện cũ, không tạo giao dịch.

Chính sách: 1 xu = 1.000đ; chia tác giả 70% / nền tảng 30%; tối thiểu 50 xu thu nhập = 50.000đ. Xu đọc truyện không được rút. Máy local chạy DEMO, không chuyển tiền thật.

Nền các trang tài khoản dùng một lớp xuyên suốt, banner không lặp lại ảnh. Menu đã bỏ Đọc truyện, Bảng xếp hạng có nền chọn. Ô phải trang chủ đổi thành Từ khóa hot dạng hashtag hai cột màu tím; danh sách chủ đề hiện được chọn sẵn, không giả định đã tính từ log tìm kiếm.

Ảnh `screenshots/withdrawal-preview.png` là bản thiết kế cũ với số liệu giả lập, không phải giao dịch thật.
