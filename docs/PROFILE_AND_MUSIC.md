# Hồ sơ và nhạc nền

## Trang cá nhân

`/tai-khoan` yêu cầu đăng nhập. Tên hiển thị được cập nhật độc lập với ID công khai. ID công khai là handle dạng `@tenban`, không phải UUID trong database. Đổi handle không làm mất ví, quyền mở chương, thư viện, ghi chú hoặc tác phẩm.

- Handle từ 3 đến 24 ký tự, bắt đầu bằng a–z, gồm chữ thường/số/gạch dưới; unique tại database.
- Lần đầu được đổi từ ID tự sinh; sau đó đủ 7×24 giờ mới đổi tiếp. Server kiểm tra thời gian bằng UTC, UI hiển thị thời điểm địa phương.
- Các thông tin khác vẫn sửa được trong khi ID đang chờ hết hạn.
- Hồ sơ có version, cập nhật từ tab cũ trả 412 để không ghi đè âm thầm.
- Email hiển thị chỉ đọc; thay đổi email cần luồng xác thực riêng, chưa triển khai.
- Avatar gồm sáu SVG tạo riêng hoặc ảnh tải lên. Ảnh qua crop vuông/preview tròn, backend giải mã JPEG/PNG và re-encode 256×256 để bỏ metadata. Không nhận URL avatar tùy ý từ client; ảnh upload phải thuộc đúng tài khoản.
- Nơi ở và giới thiệu không bắt buộc. Không thu ngày sinh/giới tính khi chưa cần cho nghiệp vụ.
- Sở thích được lưu riêng theo tài khoản, có thể đổi bất cứ lúc nào.

## Cá nhân hóa

Trang chủ hiển thị mục gợi ý riêng cho thành viên. Điểm thể loại kết hợp lựa chọn chủ động và tín hiệu đọc đã được phép ghi. Người từ chối tracking vẫn có thể chọn sở thích để dùng cá nhân hóa. Phần này là bộ xếp hạng theo sở thích/hành vi, không giả nhận là một mô hình AI đã huấn luyện. Tìm kiếm ngữ nghĩa OpenAI là chức năng riêng.

Phiên bản hiện tại ưu tiên theo thể loại, chưa có collaborative filtering, đánh giá NDCG/Recall hoặc thí nghiệm A/B. Các phép đo đó nên được bổ sung khi có tập người dùng và dữ liệu hợp lệ đủ lớn.

## Nhạc nền

Widget ở góc dưới bên phải, dùng được cả khi chưa đăng nhập:

1. Mở “Một chút nhạc”.
2. Chọn Một khu vườn yên / Mưa bên khung cửa / Dưới ánh đèn vàng.
3. Nhấn phát; có tạm dừng, tắt âm và thanh âm lượng.

Đây là các mô-típ ambient không lời được viết riêng và tổng hợp tại trình duyệt qua Web Audio, không phải bản ghi của nghệ sĩ hay luồng nhạc có bản quyền từ nền tảng khác. Mưa sử dụng noise đã lọc; các nốt có envelope, reverb và kiểm soát mức âm. Không cần tải MP3 để bản demo hoạt động. Có thể thay bằng danh mục bản ghi có quyền sử dụng ở bước phát triển sau.

Trình phát được đặt tại root layout để tiếp tục khi chuyển trang. LocalStorage chỉ giữ lựa chọn bản nhạc/âm lượng; không lưu trạng thái tự phát. Tải lại luôn bắt đầu ở trạng thái tắt. Đăng xuất dừng nhạc. Pause dừng các nguồn âm và suspend AudioContext; bộ lập lịch chỉ hoạt động khi đang phát.

Kiểm tra UI phát/tạm dừng không thay thế việc nghe thử trên tai nghe, điện thoại và loa thật để đánh giá mức âm và độ dễ chịu.
