# Class diagram và ánh xạ thực thể

Các sơ đồ class là mô hình thực thể miền/thiết kế bám cấu trúc SQL, không phải biểu đồ use case. Actor “Tác giả” không kế thừa từ một bảng “Độc giả”; tài khoản USER sở hữu tác phẩm thực hiện nghiệp vụ sáng tác. ADMIN không kế thừa quyền sáng tác của tác giả.

## Ánh xạ và kiểu dữ liệu

- Mỗi bảng có một class thực thể thiết kế trong schema-registry.json và từ điển dữ liệu.
- UUID → UUID; TEXT/VARCHAR → String; BIGINT → Long; INTEGER → Integer; BOOLEAN → Boolean; TIMESTAMPTZ → OffsetDateTime; TIMESTAMP không múi giờ → LocalDateTime.
- Khóa ghép được thể hiện bằng đầy đủ các thuộc tính PK, không tự thêm một cột id không có trong SQL.
- 1, 0..1, 0..* ở hai đầu quan hệ thể hiện bội số. Các class tham chiếu ngoài phân hệ chỉ hiển thị thuộc tính khóa để sơ đồ chi tiết không bị quá tải.
- Sơ đồ tổng quan chỉ hiển thị khóa và thuộc tính nhận diện; sơ đồ phân hệ và từ điển dữ liệu chứa đủ 299 trường.
- Không thêm method vào class persistence để làm như source đã chuyển sang JPA/DDD. Các hành vi đang nằm ở service như bên dưới.

## Từ thực thể đến class đang triển khai trong code

| Phân hệ | Thực thể thiết kế tiêu biểu | Class service hiện có |
| --- | --- | --- |
| Tài khoản | AppUser, RegistrationChallenge, LoginLimit | IdentityService, RegistrationService, LoginProtection, ProfileService |
| Nội dung | Story, Chapter, ChapterRevision, AuthorStoryNotes | CatalogService, PublishingService, ContentCodec |
| Kiểm duyệt | ReviewRound, ReviewComment | ReviewService |
| Đọc/cộng đồng | LibraryItem, ReadingProgress, StoryComment, StoryRating | ReadingService, ReaderCenterController, StoryCommunityController |
| Nạp xu | ReaderWallet, TopupOrder, ChapterUnlock, CoinLedgerTransaction | WalletService, PaymentService, SepayService |
| Rút tiền | AuthorWallet, AuthorEarning, WithdrawalRequest, PayoutAttempt | EarningsService, WithdrawalService, FinanceCipher, FinanceAuth |
| AI/theo dõi | ReadingEvent, AiRequest, StoryEmbedding | TrackingService, AiService, SemanticSearchService |

Hành vi quan trọng: PublishingService lưu/gửi/duyệt bản nháp; ReviewService tạo snapshot/nhận xét/phản hồi; WalletService cấp quyền đọc trong giao dịch; SepayService xác minh callback; EarningsService ghi nhận 70/30; WithdrawalService giữ/duyệt/chi/đối soát. Đó là lớp xử lý giao dịch, không phải bảng database mới.

## Danh sách 43 class ↔ bảng

| Class thực thể thiết kế | Bảng PostgreSQL | Số thuộc tính |
| --- | --- | ---: |
| `AppUser` | `app_users` | 13 |
| `RegistrationChallenge` | `registration_challenges` | 10 |
| `LoginLimit` | `login_limits` | 3 |
| `UserInterest` | `user_interests` | 2 |
| `AvatarAsset` | `avatar_assets` | 6 |
| `Story` | `stories` | 15 |
| `CoverAsset` | `cover_assets` | 6 |
| `Chapter` | `chapters` | 15 |
| `ChapterRevision` | `chapter_revisions` | 7 |
| `AuthorStoryNotes` | `author_story_notes` | 4 |
| `CatalogTaxonomy` | `catalog_taxonomy` | 7 |
| `ReviewRound` | `review_rounds` | 13 |
| `ReviewComment` | `review_comments` | 9 |
| `LibraryItem` | `library_items` | 3 |
| `ReadingProgress` | `reading_progress` | 6 |
| `LegacyAnnotation` | `annotations` | 10 |
| `StoryComment` | `comments` | 5 |
| `AuthorFollow` | `author_follows` | 3 |
| `NotificationRead` | `notification_reads` | 3 |
| `FavoriteStory` | `favorite_stories` | 3 |
| `SupportTicket` | `support_tickets` | 7 |
| `StoryRating` | `story_ratings` | 4 |
| `ReaderWallet` | `wallets` | 3 |
| `TopupOrder` | `topup_orders` | 14 |
| `CoinLedgerTransaction` | `ledger_transactions` | 8 |
| `CoinLedgerEntry` | `ledger_entries` | 4 |
| `ChapterUnlock` | `chapter_unlocks` | 6 |
| `PaymentWebhookReceipt` | `payment_webhook_receipts` | 8 |
| `PaymentWebhookLock` | `payment_webhook_locks` | 1 |
| `AuthorWallet` | `author_wallets` | 6 |
| `AuthorEarning` | `author_earnings` | 13 |
| `EarningLedgerTransaction` | `earning_ledger_transactions` | 7 |
| `EarningLedgerEntry` | `earning_ledger_entries` | 4 |
| `AuthorBankAccount` | `author_bank_accounts` | 10 |
| `WithdrawalRequest` | `withdrawal_requests` | 12 |
| `WithdrawalAllocation` | `withdrawal_allocations` | 4 |
| `PrivateAsset` | `private_assets` | 7 |
| `PayoutAttempt` | `payout_attempts` | 10 |
| `ReadingEvent` | `reading_events` | 9 |
| `AiRequest` | `ai_requests` | 4 |
| `StoryEmbedding` | `story_embeddings` | 5 |
| `SearchEmbedding` | `search_embeddings` | 4 |
| `AuditEvent` | `audit_events` | 6 |
