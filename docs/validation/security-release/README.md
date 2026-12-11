# Bằng chứng nghiệm thu 11/12/2026

- `release-summary.json`: phạm vi kiểm thử và giới hạn dịch vụ thật.
- `authenticated-load.json`: 100 user HTTP có đăng nhập, 1.000 truyện và 20.000 chương trên PostgreSQL/HTTPS local; không thử ngân hàng/SMTP/AI.
- `browser-result.json`: phiên Secure/HttpOnly, MFA, giao dịch dùng một lần, bình luận và hỗ trợ.
- `visual-qa-result.json`: desktop và mobile 390 px, ô phản hồi đủ rộng, không tràn ngang; ảnh dùng tài khoản giả.
- `final-operations-result.json`: age encrypted backup/restore V24, migrations, media và ledger.
- `monitoring-result.json`: Prometheus scrape thành công và 5 alert rules; chưa gửi cảnh báo ra bên ngoài.

![Bảo mật tài khoản](account-security.png)

![Thu nhập tác giả](author-income.png)

Không có mật khẩu, cookie, secret TOTP, khóa age, email/bank thật trong các báo cáo này. Không dùng dữ liệu thử làm bằng chứng đã nhận/chuyển tiền thật.
