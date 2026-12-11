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

Phản hồi collection thường có `{data:[...]}`; `/stories` thêm page/size. Chi tiết thường có `{data:{...}}`; wallet/auth/draft dùng object trực tiếp. Client nằm trong `frontend/src/lib/api.ts`.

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


## Bổ sung V20–V24

| Method | Route sau /api/v1 | Chức năng |
| --- | --- | --- |
| POST | /auth/password/forgot, /auth/password/reset | Mã reset có hạn và giới hạn thử; phản hồi không tiết lộ email |
| GET | /me/security, /me/sessions | Trạng thái MFA và phiên của chính mình |
| DELETE | /me/sessions/{id} | Thu hồi một phiên thuộc tài khoản |
| POST | /me/sessions/revoke-others, /me/security/password | Thu hồi thiết bị khác; đổi mật khẩu |
| POST | /me/security/mfa/setup, /confirm, /disable | Thiết lập/xác nhận/tắt TOTP (prefix /me/security/mfa cho mọi route) |
| POST | /me/transaction-authorizations/preview, /me/transaction-authorizations | Preview từ máy chủ và cấp quyền một lần theo intent/data/password/code |
| GET/POST | /me/refunds | Danh sách và yêu cầu hoàn phần xu chưa dùng |
| POST | /me/refunds/{id}/cancel | Hủy yêu cầu còn được hủy |
| GET | /admin/refunds | Quyền VIEW tài chính |
| POST | /admin/refunds/{id}/action, /reconcile | Duyệt/thực hiện/đối soát hoàn tiền, đúng quyền tài chính và MFA |
| POST | /admin/refunds/unlocks/{id} | Hoàn lượt mua chương và bút toán bù doanh thu |
| GET/POST | /admin/payment-reconciliation | Hàng đợi receipt ngoại lệ / đề xuất có chứng từ |
| POST | /admin/payment-reconciliation/{id} | Người khác xác nhận hoặc từ chối đề xuất, version/approve/reason/password |
| GET | /stories/{id}/comments?parentId=&before= | 50 mục/con trỏ; tổng số và nextCursor |
| POST | /stories/{id}/comments | body, parentId, mutationId |
| POST/DELETE | /stories/{story}/comments/{id}/like | Thích/bỏ thích không tạo trùng |
| DELETE | /stories/{story}/comments/{id} | Xóa nội dung (owner/admin) |
| GET/POST | /me/reports | Báo cáo của mình / tạo báo cáo nội dung |
| GET/PUT | /admin/reports[/{id}] | Hàng đợi / quyết định status,resolution,action,version |
| GET/POST | /me/support | Yêu cầu hỗ trợ của mình / tạo yêu cầu |
| GET | /me/support/{id}, /admin/support/{id} | Luồng riêng; quyền owner/admin |
| POST | /me/support/{id}/messages, /admin/support/{id}/messages | body, mutationId, version |
| GET/PUT | /admin/support[/{id}] | Hàng đợi / status,assignedTo,version |
| GET/PUT | /author/chapters/{id}/publication | version, volumeId, publishAt (ISO-8601 hoặc null) |
| DELETE | /author/chapters/{id}/publication/{release} | Hủy lịch đã duyệt của tác giả |
| POST | /author/stories/{id}/volumes | title, position |
| PUT/DELETE | /author/stories/{id}/volumes/{volume} | Đổi tên/thứ tự có version / xóa tập trống |
| GET | /author/income?page=0 | Thu nhập của chính tác giả, 30 lượt/trang |

Mọi request ghi qua session cần CSRF. Các request tài chính nhạy cảm cần `X-Transaction-Authorization`; cùng payload intent/data đã được xác nhận, đúng user/session/security_version, tối đa 3 phút, dùng một lần. Không đặt token này vào query string hoặc log. Chứng từ upload riêng không chuyển tiền; quyết định chuyển/hoàn tiền phải tham chiếu chứng từ đã lưu và được MFA ràng buộc.
