# Quan hệ vật lý và bội số — 66 khóa ngoại

Nguồn: pg_constraint trên PostgreSQL 17 sau V17. “Con → cha” mô tả FK; “1 cha → số con” suy từ PK/UNIQUE. 0..1 ở phía cha nghĩa cột FK cho phép NULL. DB không bắt buộc một cha phải có ít nhất một con.

| Bảng con | Cột FK | Bảng cha | Cột được tham chiếu | Mỗi con → cha | Mỗi cha → con |
| --- | --- | --- | --- | --- | --- |
| `ai_requests` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `annotations` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `annotations` | `revision_id` | `chapter_revisions` | `id` | 1 | 0..n |
| `annotations` | `chapter_id, revision_id` | `chapter_revisions` | `chapter_id, id` | 1 | 0..n |
| `annotations` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `audit_events` | `actor_id` | `app_users` | `id` | 0..1 | 0..n |
| `author_bank_accounts` | `author_id` | `app_users` | `id` | 1 | 0..n |
| `author_bank_accounts` | `verified_by` | `app_users` | `id` | 0..1 | 0..n |
| `author_earnings` | `author_id` | `app_users` | `id` | 1 | 0..n |
| `author_earnings` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `author_earnings` | `unlock_id` | `chapter_unlocks` | `id` | 1 | 0..1 |
| `author_follows` | `author_id` | `app_users` | `id` | 1 | 0..n |
| `author_follows` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `author_story_notes` | `story_id` | `stories` | `id` | 1 | 0..1 |
| `author_wallets` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `avatar_assets` | `owner_id` | `app_users` | `id` | 1 | 0..n |
| `chapter_revisions` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `chapter_unlocks` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `chapter_unlocks` | `ledger_transaction_id` | `ledger_transactions` | `id` | 1 | 0..n |
| `chapter_unlocks` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `chapters` | `id, published_revision` | `chapter_revisions` | `chapter_id, id` | 0..1 | 0..n |
| `chapters` | `story_id` | `stories` | `id` | 1 | 0..n |
| `comments` | `story_id` | `stories` | `id` | 1 | 0..n |
| `comments` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `cover_assets` | `owner_id` | `app_users` | `id` | 1 | 0..n |
| `earning_ledger_entries` | `transaction_id` | `earning_ledger_transactions` | `id` | 1 | 0..n |
| `earning_ledger_transactions` | `actor_id` | `app_users` | `id` | 0..1 | 0..n |
| `earning_ledger_transactions` | `author_id` | `app_users` | `id` | 1 | 0..n |
| `favorite_stories` | `story_id` | `stories` | `id` | 1 | 0..n |
| `favorite_stories` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `ledger_entries` | `transaction_id` | `ledger_transactions` | `id` | 1 | 0..n |
| `ledger_transactions` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `library_items` | `story_id` | `stories` | `id` | 1 | 0..n |
| `library_items` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `notification_reads` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `payment_webhook_receipts` | `order_id` | `topup_orders` | `id` | 0..1 | 0..n |
| `payout_attempts` | `confirmed_by` | `app_users` | `id` | 0..1 | 0..n |
| `payout_attempts` | `evidence_asset_id` | `private_assets` | `id` | 0..1 | 0..n |
| `payout_attempts` | `operator_id` | `app_users` | `id` | 1 | 0..n |
| `payout_attempts` | `withdrawal_id` | `withdrawal_requests` | `id` | 1 | 0..1 |
| `private_assets` | `owner_id` | `app_users` | `id` | 1 | 0..n |
| `reading_events` | `chapter_id` | `chapters` | `id` | 0..1 | 0..n |
| `reading_events` | `story_id` | `stories` | `id` | 0..1 | 0..n |
| `reading_events` | `user_id` | `app_users` | `id` | 0..1 | 0..n |
| `reading_progress` | `story_id, chapter_id` | `chapters` | `story_id, id` | 1 | 0..n |
| `reading_progress` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `reading_progress` | `story_id` | `stories` | `id` | 1 | 0..n |
| `reading_progress` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `review_comments` | `reviewer_id` | `app_users` | `id` | 1 | 0..n |
| `review_comments` | `round_id` | `review_rounds` | `id` | 1 | 0..n |
| `review_rounds` | `chapter_id` | `chapters` | `id` | 1 | 0..n |
| `review_rounds` | `reviewer_id` | `app_users` | `id` | 0..1 | 0..n |
| `stories` | `owner_id` | `app_users` | `id` | 1 | 0..n |
| `story_embeddings` | `story_id` | `stories` | `id` | 1 | 0..n |
| `story_ratings` | `story_id` | `stories` | `id` | 1 | 0..n |
| `story_ratings` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `support_tickets` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `topup_orders` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `user_interests` | `user_id` | `app_users` | `id` | 1 | 0..n |
| `wallets` | `user_id` | `app_users` | `id` | 1 | 0..1 |
| `withdrawal_allocations` | `earning_id` | `author_earnings` | `id` | 1 | 0..n |
| `withdrawal_allocations` | `withdrawal_id` | `withdrawal_requests` | `id` | 1 | 0..n |
| `withdrawal_requests` | `author_id, environment, bank_account_id` | `author_bank_accounts` | `author_id, environment, id` | 1 | 0..n |
| `withdrawal_requests` | `approved_by` | `app_users` | `id` | 0..1 | 0..n |
| `withdrawal_requests` | `author_id` | `app_users` | `id` | 1 | 0..n |
| `withdrawal_requests` | `bank_account_id` | `author_bank_accounts` | `id` | 1 | 0..n |

## Reference logic, không phải FK vật lý

- `audit_events.target_id`: tham chiếu đa hình theo action, không tạo quan hệ giả tới mọi bảng.
- `ledger_entries.account_key`, `earning_ledger_entries.account_key`: khóa tài khoản sổ cái có thể là tài khoản hệ thống, không đơn giản là user_id.
- `notification_reads.event_key`: khóa thông báo tổng hợp, chưa có bảng notifications để FK.
- `reading_events.session_id`: phiên đo lường, không là session đăng nhập.
- `blocks_json`/`anchors_json` và block_id: cấu trúc JSON text, tính đúng đoạn được service kiểm tra theo snapshot/checksum.
- `stories.genre`, `user_interests.genre`: tên thể loại chính/sở thích; v1 chưa có FK hay bảng nối nhiều thể loại/thẻ với catalog_taxonomy.
- `topup_orders.package_id`: gói do service định nghĩa và snapshot amount/coins; chưa có bảng gói nạp.

Quan hệ `chapters → chapter_revisions` và `chapter_revisions → chapters` là vòng có chủ đích. Tạo Chapter chưa có con trỏ công bố, tạo Revision thuộc Chapter rồi cập nhật con trỏ; không chèn con trỏ tới Revision chưa tồn tại.
