# Thu nhập tác giả và rút tiền

Cập nhật 10/12/2026. Tài liệu này cập nhật quyết định tài chính sau bản BA v1 ngày 09/12/2026.

## Chính sách đã chốt

- Nạp 10.000đ nhận 10 xu; 1 xu có giá trị quy đổi 1.000đ.
- Mỗi lượt **mua mới thành công** một chương trả phí ghi nhận doanh thu một lần. Đọc lại, chương miễn phí, tác giả đọc truyện của mình và yêu cầu mua lặp không tạo doanh thu mới.
- Tác giả hưởng 70%, nền tảng 30%. Ví dụ 10 người mua mới chương giá 2 xu: gross 20 xu, tác giả 14 xu = 14.000đ, nền tảng 6 xu = 6.000đ.
- Rút tối thiểu **50 xu thu nhập = 50.000đ**, theo số xu nguyên. Phần xu lẻ vẫn được giữ: bán chương 1 xu tạo thu nhập 0,7 xu, không làm tròn xuống mất quyền lợi. Database lưu VNĐ nguyên bằng BIGINT; không dùng số thực để tính tiền.
- Xu nạp để đọc và xu thu nhập là hai số dư riêng. Không có chức năng rút xu nạp để đọc hoặc chuyển xu thử thành tiền thật.
- Không thu phí rút trong phiên bản này; phí chuyển khoản ngân hàng nếu phát sinh do người vận hành xử lý ngoài hệ thống. Không khấu trừ ngầm vào số tác giả nhận. Thời gian xử lý không được coi là SLA cố định.
- Quản trị duyệt, chuyển khoản ngoài website, lưu chứng từ và đối soát. Website **không gọi API tự chuyển tiền**.

## Các trang và thao tác

- `/rut-tien`: thu nhập từ backend, ngân hàng nhận tiền, gửi/hủy yêu cầu, số xu khả dụng/đang giữ, tổng đã nhận và lịch sử.
- `/quan-tri/rut-tien`: chỉ ADMIN. Xem ngân hàng đã che số; xác thực lại để xem số đầy đủ, xác minh chính chủ, duyệt/từ chối yêu cầu, bắt đầu chi, tải chứng từ, xác nhận đã trả hoặc xử lý chưa rõ kết quả.
- `/rut-tien?preview=1`: bản phác thảo giao diện cũ, dùng dữ liệu trong bộ nhớ, không tạo bất kỳ giao dịch tài chính nào. Không dùng bản này để kiểm thử backend.

## Luồng chạy

1. Chương được mua thành công: trừ ví đọc, cấp quyền chương, tạo khoản thu nhập, tăng ví tác giả và ghi journal VNĐ trong **cùng một transaction**. Một unlock tối đa một earning, tỷ giá 1000 và tỷ lệ 7000/3000 basis points được chụp lại từng earning.
2. Tác giả thêm ngân hàng bằng mật khẩu hiện tại. Tài khoản chờ quản trị kiểm tra và xác minh chính chủ; không tự xác minh bằng tên hiển thị.
3. Tác giả chọn số tiền và ngân hàng đã xác minh, xác thực lại mật khẩu và gửi yêu cầu với Idempotency-Key. Server kiểm tra chủ sở hữu, môi trường, mức tối thiểu, số dư và yêu cầu đang mở.
4. Server giữ số tiền: AVAILABLE giảm, RESERVED tăng; phân bổ về các earning gốc. Mỗi tác giả có tối đa một yêu cầu mở trong mỗi môi trường.
5. Quản trị có thể duyệt hoặc từ chối khi chưa chi. Tác giả chỉ hủy khi REQUESTED. Từ chối/hủy trả lại số tiền đúng một lần, giữ lịch sử.
6. Sau APPROVED, quản trị chọn Bắt đầu chi rồi chuyển khoản bằng ngân hàng. DB không giữ khóa trong thời gian người quản trị thao tác ngoài website.
7. Quản trị đối soát đúng số tiền, tài khoản, mã ngân hàng và chứng từ riêng; nhập mật khẩu lại rồi xác nhận PAID. Mã ngân hàng được chuẩn hóa chữ hoa và không được dùng cho hai lần chi.
8. Nếu chưa rõ kết quả: RECONCILIATION_REQUIRED, tiền tiếp tục bị giữ; không tự hoàn, không tự chi lại. Sau khi ngân hàng xác nhận thành công thì PAID; nếu xác nhận **không có tiền chi**, quản trị cung cấp chứng từ/mã tra soát/lý do rồi kết thúc REJECTED, trả lại khoản giữ. Không giải phóng tiền chỉ vì timeout.

REQUESTED → APPROVED → PROCESSING → PAID. Nhánh ngoại lệ: REQUESTED → CANCELLED; REQUESTED/APPROVED → REJECTED; PROCESSING → RECONCILIATION_REQUIRED → PAID hoặc REJECTED có xác minh ngân hàng. `payout_attempts` kết thúc SUCCEEDED hoặc FAILED tương ứng.

## Bảo mật và toàn vẹn đã triển khai

- Session/CSRF và kiểm tra USER/ADMIN trên server; truy vấn tác giả theo chủ thể trong session. ADMIN không dùng API tác giả; tác giả không đọc chứng từ/quản lý chi.
- Nhập lại mật khẩu cho thêm ngân hàng, gửi/hủy rút và các mutation quản trị nhạy cảm. BCrypt kiểm tra mật khẩu, giới hạn thử sai tài chính dùng DB và được commit riêng trước transaction tài chính.
- Ngân hàng đầy đủ và ảnh chứng từ được mã hóa AES-256-GCM với nonce ngẫu nhiên, khóa ngoài DB. API danh sách chỉ trả số che. Mở số ngân hàng được ghi audit; không ghi mật khẩu hoặc số đầy đủ vào audit.
- Chứng từ không nằm trong `/media`; tải qua API ADMIN, Cache-Control no-store. Chỉ PNG/JPEG dưới 2 MB, kích thước tối đa 4000×4000, kiểm tra nội dung và tái mã hóa thành PNG trước khi lưu mã hóa.
- Khóa ví tác giả trước, sau đó request và earning; version, idempotency, UNIQUE và ràng buộc DB chống rút/mua/chi lặp. Xung đột không được tự đổi thành thành công.
- Sổ VNĐ đối ứng có tổng bằng 0 cho mỗi transaction. Mutation lỗi phải rollback cả ví, quyền chương, earning, allocation và journal.
- `cash_balance_coins` chỉ tăng khi webhook SePay đã xác thực và khớp đơn. Không backfill xu cũ thành xu thật. Mua trong LIVE chỉ chấp nhận xu có nguồn ngân hàng này; DEMO không tiêu nguồn xu thật.
- Một người quản trị không được tự xác minh ngân hàng hoặc duyệt/chi cho chính mình. Phiên bản khóa luận hiện dùng role ADMIN chung; chưa tách FINANCE_OPERATOR/FINANCE_APPROVER.

Đây là các kiểm soát ứng dụng, không phải cam kết chống gian lận tuyệt đối. Chi trả thật cần vận hành HTTPS/cookie Secure, ngân hàng chính chủ, bảo vệ khóa, sao lưu/đối soát, quyền tài chính riêng và đánh giá bảo mật. Xác thực lại hiện dùng mật khẩu; chưa có MFA riêng cho lệnh rút. Ảnh chứng từ không thay thế sao kê ngân hàng.

## Cấu hình

```env
# Khóa base64 giải mã được 32 bytes ngẫu nhiên. Không commit, không in vào log.
PAYOUT_ENCRYPTION_KEY=
# DISABLED | DEMO | MANUAL
PAYOUT_MODE=DISABLED
```

- DEMO cần APP_DEMO=true; dữ liệu có nhãn thử nghiệm, có lưu DB nhưng không có tiền thật.
- MANUAL chỉ mở khi APP_DEMO=false và có khóa hợp lệ. Dùng database LIVE riêng khi vận hành thật; không đổi tên môi trường để hợp thức hóa dữ liệu demo.
- Khóa mã hóa phải được giữ ổn định và sao lưu an toàn; thay khóa tùy tiện khiến ngân hàng/chứng từ cũ không đọc được. Chưa có quy trình rotation nhiều phiên bản khóa.
- Launcher đã đọc biến PAYOUT_. Máy này được cấu hình DEMO, không mở MANUAL hoặc tự kiểm tra chuyển khoản thật.
- Không tự chuyển thu nhập cho các unlock lịch sử trước V16: nguồn xu cũ chưa chứng minh là tiền thật.

## Database thực tế V16

V1–V15 có 34 bảng. V16 thêm **9 bảng**, tổng hiện tại 43 bảng, cùng cột `wallets.cash_balance_coins`. Không sửa các migration cũ.

| Bảng | Trách nhiệm và khóa chính |
| --- | --- |
| author_wallets | Cache AVAILABLE/RESERVED/total_paid VNĐ, version; PK (user_id, environment). |
| author_earnings | Một khoản theo unlock_id UNIQUE; giá và tỷ lệ snapshot; môi trường không đổi. |
| earning_ledger_transactions | Header journal VNĐ; reference_key UNIQUE, actor. |
| earning_ledger_entries | Các dòng đối ứng VNĐ; transaction_id FK. |
| author_bank_accounts | Ngân hàng theo tác giả/môi trường; ciphertext, masked, holder, trạng thái xác minh. Không có API sửa đè tài khoản đã dùng. |
| withdrawal_requests | Ngân hàng nhận cố định, số tiền, trạng thái/version; UNIQUE(author_id,idempotency_key). |
| withdrawal_allocations | Truy về earning gốc; PK(withdrawal_id,earning_id), RESERVED/PAID/RELEASED. |
| private_assets | Chứng từ mã hóa trong DB; owner, environment, checksum, MIME. |
| payout_attempts | Một attempt thủ công mỗi request; mã ngân hàng UNIQUE, chứng từ, số tiền thực chi, người đối soát. Thất bại kết thúc request; nếu muốn rút tiếp tác giả tạo request mới. |

So với BA v1 mục tiêu 58 bảng, V16 triển khai trước nhóm tiền cốt lõi, bổ sung khóa môi trường để chống trộn DEMO/LIVE. Những bảng còn lại trong BA vẫn là kế hoạch, không phải đã tạo. `revenue_policies`, `financial_reconciliations`, outbox, refund/reversal và phân quyền tài chính chi tiết chưa triển khai; tỷ giá/tỷ lệ trong bản này cố định bằng code/check và snapshot trên earning. Khi đổi chính sách phải tạo migration/phiên bản chính sách mới, không tính lại lịch sử.

## API

Base `/api/v1`. API không trả mật khẩu, khóa mã hóa hoặc ciphertext qua danh sách.

| Quyền | Endpoint |
| --- | --- |
| USER | GET /author/earnings/summary; GET /author/bank-accounts; POST /author/bank-accounts |
| USER | GET/POST /author/withdrawals; POST /author/withdrawals/{id}/cancel |
| ADMIN | GET /admin/finance |
| ADMIN | POST /admin/finance/bank-accounts/{id}/reveal hoặc /verify |
| ADMIN | POST /admin/finance/withdrawals/{id}/action (APPROVE/REJECT/BEGIN/UNKNOWN) |
| ADMIN | POST /admin/finance/evidence (multipart file,password); GET /admin/finance/evidence/{id} |
| ADMIN | POST /admin/finance/withdrawals/{id}/confirm; POST .../{id}/resolve-failed |

Mutation có mật khẩu, CSRF, version và Idempotency-Key tại tạo rút. Chứng từ/xác nhận phải thuộc cùng môi trường; chứng từ xác nhận phải được tải bởi chính người đang đối soát. Ảnh upload thành công nhưng confirm lỗi có thể để lại tài sản chưa tham chiếu; chưa có job dọn chứng từ orphan.

## Kiểm chứng và giới hạn

Xem [VALIDATION.md](VALIDATION.md) cho kết quả hiện tại. Bộ `WithdrawalIntegrationTest` gồm concurrency mua/rút, 70/30, nguồn xu demo, min 50 xu, encryption, rollback, quyền/CSRF, giới hạn mật khẩu, đối soát thành công/thất bại và tiền nguyên. `LiveEarningsIntegrationTest` dùng webhook giả lập riêng, không chuyển tiền thật. Có lớp Testcontainers PostgreSQL để chạy khi Docker Linux engine sẵn sàng; không coi H2 là kiểm chứng production PostgreSQL.

Chưa kiểm chứng ngân hàng thật, chưa tự chia tiền qua API ngân hàng, chưa có hoàn tiền/reversal sau PAID và chưa chứng nhận số dư bằng sao kê thực. Duyệt chi hiện có thể do một ADMIN thực hiện; muốn tách người duyệt/người chuyển/người đối soát cần RBAC/maker-checker riêng theo BA.

Tham khảo kỹ thuật: [OWASP Transaction Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) và [SePay Webhooks](https://developer.sepay.vn/vi/sepay-webhooks). Webhook thông báo giao dịch không đồng nghĩa có API chi tiền.

### Chạy lại kiểm thử rút tiền

Backend (JDK 21+, Maven, dùng DB H2 in-memory riêng):

```powershell
cd backend
mvn -Dtest=WithdrawalIntegrationTest,LiveEarningsIntegrationTest,CoreIntegrationTest,SepayIntegrationTest test
```

Giao diện (chạy source ở localhost:3000 trước; dùng Edge đã cài):

```powershell
cd frontend
npm run test:finance-ui
```

Kết quả và ảnh tại `frontend/test-results/finance-ui/` (đã gitignore). Script UI dùng fixtures cho API tài chính và chặn mutation ngoài fixtures, không tạo tài khoản ngân hàng hay giao dịch tiền thật. Có thể đặt FINANCE_UI_BASE_URL khi đổi cổng; PLAYWRIGHT_CHANNEL khi dùng browser Playwright khác đã cài. Bộ backend và UI là hai lớp kiểm chứng riêng, không giả định fixture là kiểm thử ngân hàng thật.

Ảnh kiểm tra hiện tại (API fixtures có nhãn thử nghiệm, không phải giao dịch thật): [Tác giả](screenshots/withdrawal-author.png), [Quản trị](screenshots/withdrawal-admin.png), [Nền tài khoản](screenshots/account-background.png), [Từ khóa hot](screenshots/hot-keywords.png).
