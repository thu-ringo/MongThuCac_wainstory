# API v1

Trạng thái hiện tại: [FEATURES.md](FEATURES.md). `GET /stories/{id}/comments` trả `{ data, total }`: 50 bình luận mới nhất và tổng số trong database.

Base browser: `/api/v1`. Gọi trực tiếp local: `http://127.0.0.1:8090/api/v1`.

Xác thực bằng cookie session. Trước mutation, GET `/auth/csrf`, gửi cookie nhận được và header `X-XSRF-TOKEN` bằng trường `token`. Không dùng tài khoản admin trong frontend để vượt quyền.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| GET | /config | Chế độ demo/thanh toán |
| GET | /stories?q=&genre=&page=0&size=24 | Danh sách metadata, size 1–100 |
| GET | /stories/{id-or-slug} | Chi tiết truyện |
| GET | /stories/{id-or-slug}/chapters | Mục lục và quyền người hiện tại |
| GET | /chapters/{uuid} | Metadata chương, không có text |
| GET | /chapters/{uuid}/content | Nội dung, kiểm tra quyền trước khi đọc body |
| GET | /auth/me | Hồ sơ hiện tại hoặc user rỗng |
| POST | /auth/register/request-otp | email, displayName, password; trả challengeId, không tạo tài khoản |
| POST | /auth/register/verify | challengeId, otp; tạo tài khoản sau xác thực |
| POST | /auth/login | email, password |
| POST | /auth/logout | Hủy session |
| GET | /me/library | Truyện đã lưu |
| POST / DELETE | /me/library/{storyId} | Lưu/bỏ khỏi thư viện |
| GET | /packages | Gói xu cố định |
| GET | /me/wallet | Số dư và tối đa 100 giao dịch gần nhất |
| POST | /me/topups | packageId, header Idempotency-Key |
| POST | /me/topups/{orderId}/simulate | Giả lập callback cho chính đơn của mình, chỉ demo |
| POST | /payments/mock/callback | orderId, amountVnd, signature HMAC |
| POST | /chapters/{chapterId}/unlock | expectedPrice; không lấy giá từ client làm giá bán |
| GET | /author/stories | Truyện của mình |
| POST | /author/stories | title, synopsis, genre, coverId nullable |
| POST | /author/stories/{storyId}/chapters | Thêm chương theo thứ tự |
| GET / PUT | /author/chapters/{chapterId}/draft | Đọc/lưu title, html, version, policy, coinPrice |
| POST | /author/chapters/{chapterId}/submit | Gửi kiểm duyệt |
| POST | /covers | multipart field file; JPEG/PNG 9:16, 360×640 đến 1440×2560, tối đa 5 MB |
| GET | /admin/reviews | Hàng đợi kiểm duyệt |
| POST | /admin/chapters/{chapterId}/decision | approve, note |
| GET / POST | /me/annotations | Query chapterId / payload ghi chú |
| DELETE | /me/annotations/{noteId} | Xóa ghi chú riêng |
| GET / PUT | /me/progress/{storyId} | Đọc/lưu chapterId, blockId, version |
| GET / POST | /stories/{storyId}/comments | Đọc/viết bình luận text |
| GET | /ai/status | Trạng thái cấu hình, không trả API key |
| POST | /ai/search | query, genre, consent; yêu cầu đăng nhập, OpenAI embeddings |
| POST | /ai/ask | question, chapterId nullable, consent; yêu cầu đăng nhập |
| POST | /tracking/events | id, sessionId, storyId, chapterId nullable, type, activeSeconds, progressPercent, consent |
| GET | /author/analytics | Thống kê truyện của chính tác giả |
| GET | /admin/analytics | Thống kê toàn thư viện |
| GET | /me/recommendations | Gợi ý theo thể loại quan tâm, không phải embedding |
| DELETE | /me/tracking | Xóa thống kê hành vi gắn với tài khoản |
| GET / PUT | /me/profile | Hồ sơ/sở thích; PUT cần version, displayName, handle, bio, location, interests, avatarId/ avatarPreset |
| POST | /avatars | multipart file; JPEG/PNG vuông, 128–2048 px, chuẩn hóa 256×256 |

Phản hồi collection thường có `{data:[...]}`; `/stories` thêm page/size. Chi tiết thường có `{data:{...}}`; wallet/auth/draft dùng object trực tiếp. Client nằm trong `web/src/lib/api.ts`.

Lỗi có `{code,message}` và HTTP status tương ứng. Các mã chính: `LOGIN_REQUIRED` 401, `CHAPTER_LOCKED` 402, `NOT_OWNER` 403, không tồn tại 404, `INSUFFICIENT_COINS`/`PRICE_CHANGED`/`PROGRESS_CONFLICT` 409, `REVISION_CONFLICT` 412, ảnh quá lớn 413.

Payload ghi chú:

```json
{
  "mutationId":"UUID",
  "chapterId":"UUID",
  "revisionId":"UUID",
  "anchors":[{"blockId":"ID từ content","start":0,"end":5,"quote":"đoạn khớp chính xác"}],
  "note":"Ghi chú riêng",
  "color":"yellow"
}
```

`end-start` phải bằng độ dài quote tính bằng UTF-16; ví dụ minh họa trên cần thay bằng quote thực tế trong chương. Các màu hợp lệ: yellow, mint, pink.
