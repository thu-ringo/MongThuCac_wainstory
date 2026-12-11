# Wain Story — bảo mật, tài chính và nghiệp vụ bổ sung

## Tài khoản và phiên làm việc

Mở `/bao-mat` từ Cài đặt tài khoản. Người dùng có thể đổi mật khẩu, xem các thiết bị đăng nhập, thu hồi một phiên hoặc đăng xuất các thiết bị khác. Quên mật khẩu tại `/quen-mat-khau`: email tồn tại hay không đều trả cùng dạng phản hồi, mã hết hạn sau 10 phút, giới hạn số lần thử và chỉ dùng một lần. Đổi/reset mật khẩu thu hồi toàn bộ phiên và các quyền xác nhận giao dịch cũ.

Mật khẩu dùng BCrypt, không mã hóa để giải ngược. Khóa `SECURITY_ENCRYPTION_KEY` riêng, Base64 của 32 byte ngẫu nhiên, bảo vệ secret TOTP và nội dung thư trong outbox bằng AES-GCM. Không đổi khóa tùy ý khi đã có dữ liệu; sao lưu khóa tách biệt với DB. Cấu hình mẫu không chứa khóa thật. Production từ chối khóa rỗng/default.

Bật TOTP bằng ứng dụng xác thực, nhập secret thủ công và xác nhận mã. Hệ thống trả 10 mã khôi phục một lần; người dùng lưu ở nơi riêng. Secret/codes không lưu vào localStorage. Sau bật MFA, đăng nhập cần yếu tố thứ hai. Mã TOTP đã sử dụng không được dùng lại; mã khôi phục chỉ dùng một lần.

Giao dịch tài chính hiển thị số tiền/người nhận, kiểm tra mật khẩu và yếu tố thứ hai. Quyền xác nhận tồn tại 3 phút, gắn với user, phiên, epoch và hash đầy đủ nội dung; sửa số tiền/tài khoản/chứng từ sẽ bị từ chối. Đổi trang hoặc đăng xuất hủy bước xác nhận đang mở. Quản trị không mặc nhiên có mọi quyền tài chính: VIEW, VERIFY_BANK, APPROVE, EXECUTE, RECONCILE do người phụ trách được cấu hình bên ngoài ứng dụng cấp.

## Xu, hoàn tiền và đối soát

Giữ tỷ giá 10.000đ = 10 xu; rút từ 50 xu thu nhập = 50.000đ. Không cho rút tiền trực tiếp từ ví xu nạp. Một lần mở chương 2 xu tạo 2.000đ doanh thu gộp, 1.400đ thu nhập tác giả và 600đ phần nền tảng. Thu nhập lưu VNĐ nguyên, tránh làm tròn mất phần 0,4 xu. DEMO và LIVE tách biệt.

`/hoan-tien`: độc giả yêu cầu hoàn phần xu xác minh chưa chi tiêu của đơn nạp, chọn ngân hàng đã được xác minh. Các lô xu ghi rõ nguồn, phần đã chi và phần còn lại. Xu yêu cầu được giữ; hủy/từ chối trước khi chi giải tỏa đúng một lần. Quản trị xử lý ở `/quan-tri/hoan-tien`. Kết quả chi chưa rõ phải giữ trạng thái cần đối soát; chỉ chứng từ xác nhận thất bại mới giải tỏa. Mã ngân hàng không dùng lại giữa hoàn tiền và rút thu nhập.

Hoàn một lượt mua chương tạo bút toán bù, trả xu người đọc và thu hồi quyền đọc của lượt mua đó. Nếu phần tác giả đã được trả, tạo khoản cần thu hồi và bù vào thu nhập tương lai; chặn rút khi còn công nợ. Nếu nguồn thu đang giữ cho lệnh rút, xử lý lệnh rút trước để tránh ghi nhận hai lần. Chính sách hiện tại: một giao dịch mua đã hoàn không được mua lại tự động; cần hỗ trợ kiểm tra trước. Chưa có chargeback từ mạng thẻ vì hiện chỉ thiết kế nhận chuyển khoản ngân hàng.

`/quan-tri/doi-soat`: nhận callback đã xác thực nhưng trễ/không khớp/không tìm thấy đơn. Chỉ cộng khi số tiền thực nhận khớp đúng một đơn SePay chưa được xử lý. Không đổi người nhận đối với receipt đã gắn đơn khác. Một nhân sự có RECONCILE tải chứng từ và lập đề xuất; người khác có RECONCILE + APPROVE kiểm tra độc lập và xác nhận bằng MFA. DB khóa receipt/đơn/ví và giữ khóa duy nhất nguồn nạp để chống callback lặp và xác nhận đồng thời. Thừa/thiếu tiền được giữ để tra soát, không tự suy đoán số xu. Đây không phải API chuyển tiền ra ngân hàng.

## Bình luận, báo cáo và hỗ trợ

Bình luận có tổng số, con trỏ tải thêm 50 mục, một cấp phản hồi, thích/bỏ thích, xóa nội dung của mình. Chỉ tài khoản có quyền truyện được xem bình luận bản nháp. Xóa gốc giữ chỗ khi còn phản hồi; không xóa đứt quan hệ. Mutation UUID chống gửi trùng sau gián đoạn mạng.

Báo cáo tại truyện/chương/bình luận; xem kết quả tại `/bao-cao`. Quản trị xem `/quan-tri/bao-cao`, ghi căn cứ, chọn thao tác rõ ràng: không tác động nội dung, ẩn truyện/chương hoặc xóa nội dung bình luận. Không tự xử lý báo cáo của mình hoặc tác phẩm mình. Lưu excerpt/revision làm căn cứ, không gửi văn bản chương trả phí cho người không có quyền.

Hỗ trợ ở `/ho-tro` có lịch sử, luồng trao đổi riêng và thông báo khi nhân sự trả lời. `/quan-tri/ho-tro` lọc/phân công/đổi trạng thái và theo dõi mốc phản hồi lần đầu (mặc định 48 giờ, cấu hình backend). Mốc này là mục tiêu vận hành cấu hình, không phải cam kết nhân sự trực 24/7. Luồng tối đa 500 phản hồi; yêu cầu đóng cần quản trị mở lại hoặc tạo yêu cầu mới. Không đính kèm file hỗ trợ trong bản này; chứng từ tài chính có luồng riêng được mã hóa.

## Tập và lịch đăng chương

Phòng sáng tác có Lịch đăng & tập truyện. Chọn lịch ít nhất 5 phút sau hiện tại và trong 90 ngày. Lịch không thay thế kiểm duyệt: chỉ revision đã được duyệt mới vào hàng đợi. Nếu thời gian dự kiến đã qua lúc quản trị duyệt, chương được công bố ngay khi duyệt. Worker kiểm tra mỗi 15 giây; khi dịch vụ ngừng sẽ đăng các lịch đến hạn sau khi khởi động lại, không cam kết chính xác từng giây.

Bản sửa đã có lịch không được chỉnh/sửa giá/gửi lại cho tới khi tác giả hủy lịch. Đăng bản sửa theo lịch giữ nguyên title/revision đang công khai cho tới giờ công bố. Ẩn nội dung qua xử lý báo cáo hoặc lưu truyện ở trạng thái ẩn trong quản trị sẽ hủy lịch đang chờ để tránh xuất hiện lại. Tập chỉ thuộc một truyện; chương tham chiếu tập cùng truyện; không xóa tập còn chương. Thứ tự chương toàn truyện không thay đổi khi phân tập.

`/thu-nhap` hiển thị số dư khả dụng, phần đang giữ, đã trả, khoản cần thu hồi, lịch sử lượt mở và tổng 70/30. Không lộ danh tính người mua. Biểu đồ theo ngày UTC, có dữ liệu thực từ ledger/earnings; không điền số liệu minh họa vào tài khoản thật.

## Vận hành và điều kiện còn cần cấu hình

Production: PostgreSQL 17, Flyway V1–V24, HTTPS proxy, secure/HttpOnly cookie, chặn cấu hình thử nghiệm và hạn chế đọc hàng loạt. API hiện giữ session và rate limit trong một instance; mở nhiều replica cần shared session/limiter và nghiệm thu thêm. Header IP chỉ được tin khi proxy riêng ghi đè và API không được mở trực tiếp ra Internet.

Backup dùng pg_dump custom + media, hash và manifest, mã hóa age bằng public recipient. Restore drill giải mã bằng offline key vào tên DB mới, kiểm tra migrations/ledger cân bằng/media và tự dọn DB thử. Bộ Compose có Prometheus/5 cảnh báo. Sao lưu ngoài máy, thời hạn lưu trữ và nơi nhận cảnh báo phải được cấu hình theo hạ tầng thực; chưa giả định đã có dịch vụ cloud hoặc đã gửi cảnh báo tới người trực.

Trước khi mở thật: đăng ký SePay/ngân hàng và kiểm thử tiền thật có kiểm soát; cấu hình SMTP và xác nhận thư được nhận; chọn domain/hosting/HTTPS công khai; lưu bí mật/khóa phục hồi an toàn; backup offsite và diễn tập; phân công hai nhân sự tài chính. Không dùng tài khoản giả/chứng từ giả của kiểm thử. API AI và OAuth của bên thứ ba vẫn cần tài khoản/cấu hình tương ứng; không gọi API trả phí trong đợt nghiệm thu này.
