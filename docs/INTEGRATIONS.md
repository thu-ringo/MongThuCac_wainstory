# Kết nối OpenAI và Gmail SMTP

Tệp riêng: `.env.local` ở thư mục gốc source. Launcher nạp tệp này vào môi trường của backend. File đã được loại khỏi Git và gói mã nguồn bàn giao. Không điền khóa vào React, biến `NEXT_PUBLIC_*`, ảnh chụp, Postman collection công khai hoặc chat.

## OpenAI

Điền trên máy:

```dotenv
AI_ENABLED=true
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=YOUR_PRIVATE_API_KEY
AI_MODEL=gpt-4.1-mini
AI_EMBEDDING_MODEL=text-embedding-3-small
```

`gpt-4.1-mini` là ví dụ model được tài liệu OpenAI liệt kê; dùng model mà API project của nhóm được phép truy cập. Có thể đổi model qua cấu hình mà không đưa khóa vào frontend.

- Tìm ngữ nghĩa: `/embeddings`, tạo vector từ tên, tác giả, thể loại và giới thiệu công khai. Cache theo model và hash nội dung; không tạo lại vector truyện nếu không đổi. Query vector giữ tối đa 24 giờ.
- Trợ lý: `/responses`, `store=false`, có giới hạn đầu ra và timeout. Ngữ cảnh đọc chỉ lấy block của đúng chương đã được kiểm tra quyền. Không truyền email, ví, mật khẩu hoặc ghi chú riêng trong prompt.
- Người dùng phải đồng ý gửi mô tả/câu hỏi tới OpenAI. Tìm kiếm từ khóa không cần kết nối AI.
- Giới hạn 30 lượt AI/giờ/tài khoản; bốn yêu cầu trợ lý đồng thời trên một instance. Lỗi provider trả thông báo riêng, không phát sinh giao dịch ví.
- Tìm ngữ nghĩa hiện dùng cosine scan với tối đa 100 truyện công bố gần nhất, phù hợp tập dữ liệu demo. Với corpus lớn cần worker indexing và PostgreSQL pgvector/ANN; chưa được xem là kết quả đo hiệu năng ở quy mô lớn.
- Khâu lấy ngữ cảnh hỏi đáp đang xếp block theo từ liên quan, còn tìm truyện dùng embedding thật. Không gọi bộ lọc từ khóa là mô hình embedding.
- Trợ lý có thể diễn giải sai; nguồn hiển thị giúp người đọc kiểm tra lại, không bảo đảm mọi nhận định của mô hình đều đúng.

Tài liệu: [OpenAI Responses](https://developers.openai.com/api/docs/guides/text), [Embeddings](https://developers.openai.com/api/docs/guides/embeddings), [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini).

## Gmail SMTP

Thay các giá trị SMTP local trong `.env.local`:

```dotenv
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_AUTH=true
MAIL_TLS=true
MAIL_USERNAME=YOUR_GMAIL_ADDRESS
MAIL_PASSWORD=YOUR_GMAIL_APP_PASSWORD
MAIL_FROM=YOUR_GMAIL_ADDRESS
```

Dùng Gmail App Password của tài khoản đã bật xác minh hai bước, không dùng mật khẩu đăng nhập Gmail thông thường. Tài khoản tổ chức có thể hạn chế App Password; khi đó cần cơ chế được quản trị viên cho phép. Hướng dẫn chính thức: [Google — Đăng nhập bằng mật khẩu ứng dụng](https://support.google.com/accounts/answer/185833?hl=vi).

`OTP_SECRET` đã được `scripts/setup-config.ps1` tạo ngẫu nhiên. Giữ riêng giá trị này và không thay trong khi người dùng đang xác thực, vì mã đang chờ sẽ không còn khớp. Thay secret khi xoay khóa theo kế hoạch vận hành.

Sau khi lưu: chạy `stop.cmd`, rồi `start.cmd`. Không cần in nội dung cấu hình ra terminal để kiểm tra.

Quy trình: tên/email/mật khẩu → gửi email chứa OTP → nhập mã → tạo tài khoản → đăng nhập. Mã 6 chữ số có hiệu lực 5 phút, dùng một lần, lưu hash kèm secret phía server. Mật khẩu được hash ngay khi tạo yêu cầu, không lưu nguyên văn. Sau năm lần nhập sai, yêu cầu bị khóa; gửi lại tối thiểu cách nhau 60 giây, có giới hạn theo địa chỉ mạng. Đăng nhập được giới hạn tám lần chưa thành công/15 phút cho cặp email–địa chỉ mạng; đăng nhập thành công xóa bộ đếm.

Email lỗi: trả `EMAIL_UNAVAILABLE` và không tạo tài khoản. SMTP là dependency tùy chọn cho đăng ký, không kéo health của toàn bộ hệ thống đọc xuống khi email tạm lỗi.

## Kiểm thử không gửi thư thật

Mặc định launcher dùng SMTP sink ở `127.0.0.1:1025`, hộp thư tại `http://127.0.0.1:8025`. Sink chỉ nhận thư trong RAM và không chuyển ra Internet. Đây là công cụ phát triển, không phải xác thực địa chỉ Gmail thật; không triển khai sink lên Internet.

Khi cấu hình `MAIL_HOST=smtp.gmail.com`, launcher không khởi tạo sink. Kiểm tra luồng thật bằng email do nhóm sở hữu. Không tự gửi hàng loạt thư thử.

## Tracking

Không tích hợp pixel quảng cáo. Người dùng chọn cho phép hoặc chỉ dùng thiết yếu trước khi ghi hành vi đọc. Các event gồm xem truyện, bắt đầu chương, heartbeat thời gian đọc và đọc đến cuối chương. Heartbeat chỉ tính khi tab hiện, có tương tác gần đây; giới hạn số giây và tần suất ở server.

Trang `/thong-ke` tổng hợp 30 ngày gần nhất. Tác giả chỉ xem số liệu truyện của mình; admin xem toàn thư viện. Xu và số lần mở khóa lấy từ ledger/entitlement server, không tin event phía trình duyệt để tính tiền. Số đọc hoàn thành là tín hiệu hành vi, không chứng minh người dùng đã hiểu nội dung.

Người dùng có thể tắt và xóa thống kê gắn tài khoản ở nút quyền riêng tư. Không thu nội dung ghi chú/phím gõ. Dữ liệu hành vi đọc giữ tối đa 90 ngày, được dọn theo giờ. Khách dùng UUID phiên ngẫu nhiên, không dùng fingerprint thiết bị.
