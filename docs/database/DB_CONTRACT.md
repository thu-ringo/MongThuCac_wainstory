# Wain Story — Chốt cấu trúc dữ liệu v1

**Cập nhật phát triển:** baseline bên dưới là V17; cấu trúc hiện hành có bổ sung phân quyền tài chính V19, tổng 44 bảng/303 trường/68 FK. Xem [EVOLUTION_V19.md](EVOLUTION_V19.md). SQL tổng đã bao gồm V1–V19; các kết quả PostgreSQL V17 không được hiểu là đã kiểm chứng PostgreSQL V19.

Ngày chốt: **10/12/2026**. Nền tảng: **PostgreSQL 17, UTF-8, public schema**. Phạm vi: **43 bảng nghiệp vụ, 299 trường, 66 khóa ngoại**, cộng bảng kỹ thuật `flyway_schema_history`. Phiên bản migration: **V1–V17**.

Đây là cấu trúc thống nhất để tiếp tục phát triển source hiện có. Không phải phương án 58 bảng từng được nêu trong tài liệu BA ban đầu; không tạo thêm bảng chỉ để mô phỏng một mục giao diện. Chưa chốt/tạo dữ liệu truyện, người dùng hay giao dịch thật.

## 1. Bộ tài liệu và nguồn đối chiếu

| Thành phần | Vai trò |
| --- | --- |
| `backend/src/main/resources/db/migration/V1…V17` | Nguồn chuẩn để nâng cấp schema theo thời gian |
| `database/01_schema.sql` | Toàn bộ lệnh tạo cấu trúc cho một database trống; gồm lịch sử migration hợp lệ |
| `DATA_DICTIONARY.md` | Đủ 299 trường, kiểu PostgreSQL, class type, NULL, mặc định, PK/FK/UNIQUE/CHECK và index |
| `schema-registry.json` | Ánh xạ máy đọc được giữa 43 bảng và 43 class thực thể thiết kế |
| `RELATIONSHIPS.md` | Đủ 66 FK, cột cha/con và bội số |
| `diagrams.html` | Xem/phóng to ERD và class diagram tổng quan, cùng 7 phân hệ chi tiết |

Các tài liệu cấu trúc được sinh từ metadata PostgreSQL sau khi chạy migration, không viết tên trường dựa vào ảnh giao diện. Khi cần thay đổi, thêm migration V18 trở lên rồi cập nhật snapshot/tài liệu; không sửa các migration đã chạy trên database dùng chung.

## 2. Quyết định thiết kế đã chốt

1. Dùng cơ sở dữ liệu quan hệ; mỗi truyện có nhiều chương, mỗi chương có nhiều phiên bản công bố và nhiều vòng duyệt.
2. Dùng UUID làm định danh nghiệp vụ. Các quan hệ nhiều–nhiều dùng bảng nối, khóa ghép và UNIQUE chống trùng.
3. Nội dung dài dùng `TEXT`. Không dùng `VARCHAR(255)` cho chương, không gộp cả truyện vào một dòng và không biến văn bản thành ảnh/PDF để lưu.
4. Bản nháp, bản gửi duyệt và bản công bố là các dữ liệu khác nhau. Người đọc không được nhận bản nháp đang sửa.
5. Giữ tên bảng/cột đang được Spring JDBC sử dụng. Chưa đổi các cột JSON text sang JSONB hoặc thêm JPA chỉ để vẽ sơ đồ.
6. Hai loại tiền được tách riêng: ví xu tiêu dùng và ví thu nhập tác giả tính bằng VNĐ nguyên. Không dùng FLOAT/DOUBLE để tính tiền.
7. Tỷ giá: **1 xu = 1.000 VNĐ**. Chia doanh thu: **tác giả 70%, nền tảng 30%**. Rút tối thiểu **50.000 VNĐ**, tương đương **50 xu thu nhập**.
8. Rút tiền qua quản trị duyệt, chuyển khoản thủ công, lưu chứng từ và đối soát. Đủ số dư không có nghĩa tự chuyển khoản ngay.
9. DEMO và LIVE tách bằng `environment`; số dư demo không biến thành khoản được chi tiền thật.
10. Không xóa dây chuyền lịch sử tài chính. V1 giữ `NO ACTION` theo FK; ẩn tác phẩm bằng trạng thái thay vì xóa các hàng đã phát sinh giao dịch.

## 3. Các phân hệ và bảng

| Phân hệ | Số bảng | Bảng |
| --- | ---: | --- |
| Tài khoản/hồ sơ | 5 | app_users, registration_challenges, login_limits, user_interests, avatar_assets |
| Truyện/nội dung | 6 | stories, cover_assets, chapters, chapter_revisions, author_story_notes, catalog_taxonomy |
| Kiểm duyệt | 2 | review_rounds, review_comments |
| Đọc/cộng đồng | 9 | library_items, reading_progress, annotations, comments, author_follows, notification_reads, favorite_stories, support_tickets, story_ratings |
| Nạp xu/mở chương | 7 | wallets, topup_orders, ledger_transactions, ledger_entries, chapter_unlocks, payment_webhook_receipts, payment_webhook_locks |
| Thu nhập/rút tiền | 9 | author_wallets, author_earnings, earning_ledger_transactions, earning_ledger_entries, author_bank_accounts, withdrawal_requests, withdrawal_allocations, private_assets, payout_attempts |
| Theo dõi/AI/audit | 5 | reading_events, ai_requests, story_embeddings, search_embeddings, audit_events |

`annotations` giữ dữ liệu ghi chú độc giả cũ để tương thích; giao diện chức năng này đã bỏ theo yêu cầu. Nó khác `review_comments`, chức năng highlight/feedback quản trị vẫn giữ. `payment_webhook_locks` là bảng kỹ thuật có 16 slot khóa, không phải 16 giao dịch mẫu.

## 4. Actor, class và bảng không phải một khái niệm

**Độc giả và Tác giả không phải hai người dùng bị nhân đôi trong DB.** Cùng một tài khoản `app_users` có quyền kỹ thuật `USER`, có thể đọc và sở hữu tác phẩm. `stories.owner_id` xác định tác giả/chủ tác phẩm. `ADMIN` là quyền quản trị; source chặn quản trị truy cập phòng sáng tác theo yêu cầu.

Không tạo bảng `readers`, `authors`, `administrators` có email/mật khẩu riêng. Nếu sau này cần phân quyền nhân viên tài chính/biên tập độc lập, thêm RBAC bằng migration riêng; v1 chưa có bảng roles/permissions đa vai trò.

43 class trong sơ đồ là **class thực thể thiết kế** ánh xạ vào 43 bảng, không phải tuyên bố source đã có 43 JPA Entity. Backend hiện dùng Spring JDBC, service và record DTO. Ví dụ `AppUser ↔ app_users`, `Chapter ↔ chapters`, `ReviewRound ↔ review_rounds`, `AuthorWallet ↔ author_wallets`.

## 5. Quan hệ cốt lõi

- AppUser **1 — 0..n** Story: tác giả sở hữu nhiều truyện; một truyện chỉ có một owner ở v1.
- Story **1 — 0..n** Chapter: `(story_id, sequence)` duy nhất; số thứ tự không trùng trong cùng truyện.
- Chapter **1 — 0..n** ChapterRevision: lưu lịch sử công bố. `chapters.published_revision` là **0..1** phiên bản hiện hành và bắt buộc thuộc chính chương đó.
- Chapter **1 — 0..n** ReviewRound; ReviewRound **1 — 0..n** ReviewComment. Một chương được gửi lại nhiều lần sau khi sửa.
- AppUser **n — n** Story qua LibraryItem, FavoriteStory và StoryRating; ba mục đích này không nhập chung một cờ.
- AppUser **n — n** Chapter qua ChapterUnlock; một cặp người dùng/chương chỉ mở khóa một lần.
- AppUser **1 — 0..1** ReaderWallet. AppUser **1 — 0..2** AuthorWallet theo cặp `(user_id, environment)` hiện có hai môi trường DEMO/LIVE.
- ChapterUnlock **1 — 0..1** AuthorEarning: một lần mua tạo tối đa một khoản thu nhập; không phải mọi lần đọc đều sinh tiền.
- WithdrawalRequest **n — n** AuthorEarning qua WithdrawalAllocation: một lệnh rút có thể lấy từ nhiều khoản thu; một khoản thu có thể được rút dần qua nhiều lệnh.
- WithdrawalRequest **1 — 0..1** PayoutAttempt ở v1. Thử chuyển lại sau khi thất bại cần yêu cầu mới; chưa mô hình hóa nhiều attempt trên cùng yêu cầu.

Các FK kép được vẽ để biểu diễn điều kiện “đúng truyện/đúng chương/đúng chủ/môi trường”, không phải quan hệ nghiệp vụ mới. Chi tiết cả 66 FK ở `RELATIONSHIPS.md`.

## 6. Lưu và xử lý nhiều văn bản

### Các nơi lưu văn bản

| Nơi lưu | Nội dung | Cách sử dụng |
| --- | --- | --- |
| chapters.draft_html | Bản nháp mới nhất | Cập nhật có draft_version |
| review_rounds.html_body, blocks_json | Snapshot lúc gửi duyệt | Không sửa snapshot khi tác giả sửa bản nháp |
| chapter_revisions.html_body, blocks_json | Snapshot đã công bố | Người đọc lấy phiên bản được published_revision trỏ tới |
| review_comments.anchors_json, body | Đoạn highlight và nhận xét | Gắn snapshot một vòng duyệt |
| author_story_notes.characters_text, private_notes | Ghi chú sáng tác riêng | Không trả cho người đọc |

`blocks_json` đang là `TEXT` chứa JSON array các `{id,type,text}`. Đây là một biểu diễn phục vụ DOM/định vị đoạn, không phải một bảng riêng cho mỗi chữ. Anchor dùng `{blockId,start,end,quote}` với offset UTF-16 phù hợp DOM/Java; `char_count` đếm Unicode code point. Hai đại lượng này không đồng nhất với số byte UTF-8 hoặc số từ.

PostgreSQL dùng TOAST để nén/lưu ngoài trang cho giá trị lớn. `TEXT` không cần đặt chiều dài tùy tiện; giới hạn kỹ thuật một giá trị không phải mục tiêu để thiết kế một chương cực lớn. Xem [TOAST](https://www.postgresql.org/docs/17/storage-toast.html) và [character types](https://www.postgresql.org/docs/17/datatype-character.html).

### Giới hạn ứng dụng và tải nội dung

- Source hiện giới hạn **100.000 Unicode code point/chương** sau làm sạch. HTML đầu vào bị giới hạn **1.000.000 đơn vị UTF-16 của Java String**, không chính xác là “1 MB”. Đây là giới hạn ứng dụng, không phải sức chứa tối đa của kiểu TEXT.
- Autosave ghi bản nháp hiện tại; không tạo một revision công bố mới cho mỗi phím gõ. Chỉ snapshot khi gửi duyệt hoặc công bố.
- API danh sách chỉ lấy metadata; không `SELECT *` chứa body chương cho trang chủ, thư viện hay xếp hạng.
- Mở một chương mới kiểm tra quyền/entitlement rồi mới trả body. Chưa cho phép thì không tải body rồi chỉ che bằng CSS.
- Frontend chỉ tải nội dung chương đang đọc, không tải toàn bộ truyện dài trong một lần.
- Ảnh bìa/ảnh đại diện nằm ở filesystem/object storage, DB giữ metadata/path. Không nhúng ảnh base64 vào HTML chương. Chứng từ riêng là ngoại lệ nhỏ đã mã hóa; phải kiểm soát dung lượng và quyền đọc.

### Ước lượng dung lượng để lập kế hoạch

Ví dụ giả định: bản nháp HTML 30 KiB/chương, mỗi snapshot HTML + blocks 55 KiB, trung bình 3 bản công bố và 2 bản gửi duyệt. Khi đó khoảng **305 KiB/chương**, trước nén, index, log và backup.

| Quy mô | Dung lượng nội dung thô theo giả định |
| --- | ---: |
| 1.000 chương | khoảng 0,29 GiB |
| 100.000 chương | khoảng 29,1 GiB |
| 1.000.000 chương | khoảng 290,9 GiB |

Đây là công thức dự trù, không phải benchmark hoặc cam kết dung lượng. Revision và snapshot khiến dung lượng lớn hơn chỉ đếm văn bản gốc. Đo bằng `pg_total_relation_size`, thống kê số revision và kích thước thật rồi điều chỉnh. TOAST có thể giảm dung lượng tùy nội dung.

V1 chưa partition toàn bộ bảng: lượng bảng lớn hơn không tự làm hệ thống nhanh hơn. Khi có số đo, ưu tiên partition theo thời gian cho reading_events/audit; giữ khóa và kế hoạch lưu trữ lịch sử. Không xóa các revision đang được con trỏ/anchor tham chiếu. Cần chính sách backup/retention trước khi vận hành thật.

## 7. Luồng dữ liệu theo nghiệp vụ

### Đăng ký

Tạo registration_challenge với password_hash, otp_hash và thời hạn → người dùng nhập OTP → kiểm tra hạn/số lần/thông tin khớp → tạo app_users và reader wallet trong transaction → đánh dấu challenge consumed. Không lưu OTP/mật khẩu rõ; không nối FK email challenge sang user vì user chưa tồn tại.

### Tác giả → quản trị → công bố

Tạo Story → tạo Chapter ở trạng thái nháp → lưu draft_version → gửi duyệt: tạo ReviewRound snapshot → quản trị tạo ReviewComment gắn anchors của snapshot → trả CHANGES_REQUESTED → tác giả phản hồi/sửa bản nháp → gửi vòng mới → quản trị duyệt đúng version/checksum → tạo ChapterRevision → cập nhật published_revision, trạng thái chương/truyện và audit trong một transaction.

V17 buộc thứ tự ghi **Chapter trước → ChapterRevision sau → cập nhật published_revision cuối**. Seed demo đã được sửa theo thứ tự này. V1 chưa có cột review_round_id trong chapter_revisions; đối chiếu lịch sử bằng chương, checksum và audit, không giả định có FK 1–1 chưa được khai báo.

### Nạp tiền qua QR

Tạo TopupOrder có amount_vnd, coins, transfer_code, hạn và snapshot tài khoản nhận → hiển thị QR theo đơn → SePay gửi webhook → xác minh secret, mã đơn, tiền, trạng thái, biên nhận trùng → ghi PaymentWebhookReceipt → khóa hàng đơn/ví → cộng xu, ghi CoinLedgerTransaction + CoinLedgerEntry → cập nhật đơn. Tất cả phần ghi tiền/cấp xu phải nằm trong transaction; không cộng xu vì người dùng bấm “đã chuyển khoản”.

Không cần lưu bitmap QR trong DB; sinh QR từ thông tin đơn. MOCK dùng thử, SEPAY cần cấu hình thật và endpoint HTTPS. Script cấu trúc không mở thanh toán thật.

### Mua chương và phân chia doanh thu

Khóa ví → kiểm tra chapter_unlocks đã có chưa → kiểm tra giá/policy chương đang công bố → trừ xu → ghi ledger → tạo unlock → tạo author_earnings/earning ledger theo nguồn tiền và môi trường → cập nhật author_wallets → commit.

Ví dụ 10 người khác nhau, mỗi người trả 2 xu: **20 xu = 20.000đ** doanh thu gộp; tác giả **14.000đ**, nền tảng **6.000đ**. Đọc lại bởi người đã mở không cộng thêm doanh thu. 1 xu được chia thành 700đ/300đ, nên lưu tiền bằng VNĐ nguyên tránh làm tròn mất 0,7 xu.

Thu nhập không tự trở thành xu tiêu dùng trong wallets. Giao diện có thể hiển thị xu thu nhập tương đương `available_vnd / 1000`; database vẫn giữ số VNĐ chính xác. Phần xu được tặng/demo không mặc nhiên tạo thu nhập LIVE có thể rút.

### Rút tiền

Tác giả chọn AuthorBankAccount đã VERIFIED, nhập ít nhất 50.000đ và bội số 1.000đ → xác thực lại → khóa AuthorWallet và nguồn thu → giữ available sang reserved, tạo WithdrawalRequest + WithdrawalAllocation và ledger → quản trị APPROVED → PROCESSING khi bắt đầu chuyển ngân hàng → ghi PayoutAttempt/evidence → đối soát đúng số tiền/tham chiếu → PAID.

Không rõ kết quả chuyển: RECONCILIATION_REQUIRED/UNKNOWN, giữ tiền chờ tra soát. Chỉ giải phóng tiền khi xác nhận không chi hoặc từ chối/hủy theo trạng thái hợp lệ. Không tự trả lại số dư vì request timeout, không chuyển lại mù khi chưa biết ngân hàng đã chi chưa.

## 8. Ràng buộc: DB bảo vệ gì, service bảo vệ gì

**DB:** PK/UNIQUE, FK đơn/ghép, số dư không âm, giới hạn giá 0–2 xu hiện hành, số sao 1–5, tỷ giá/tỷ lệ doanh thu, tổng gross bằng author + platform, môi trường hợp lệ, yêu cầu rút ít nhất 50.000đ và bội số 1.000, khóa idempotency duy nhất.

**Service trong transaction:** quyền ADMIN/chủ sở hữu, chuyển trạng thái, không tự duyệt, không tự mua để tạo doanh thu, kiểm tra số dư khi giữ/trừ, tổng các ledger entries bằng 0, tổng allocation không vượt nguồn thu, kiểm tra chữ ký webhooks, bank_reference/proof/số tiền trước PAID, làm sạch HTML và xác minh anchor. CHECK một hàng không thể tự chứng minh tổng nhiều dòng ledger hoặc quyền của người gọi HTTP.

**V17 bổ sung:** con trỏ published_revision đúng chương, reading_progress đúng truyện, annotation revision đúng chương, tài khoản rút đúng tác giả/môi trường, USER/ADMIN hợp lệ và các index đọc/đối soát thường dùng.

Không lưu khóa AES, khóa SMTP/AI, session cookie hay OTP rõ trong bảng nghiệp vụ. DB giữ ciphertext nhưng ứng dụng phải giữ khóa mã hóa ngoài DB và sao lưu khóa an toàn để có thể giải mã sau phục hồi.

## 9. Kiểu thời gian, JSON và tìm kiếm

- Schema hiện có cả TIMESTAMP và TIMESTAMPTZ để tương thích code/migration đã có. V1 không âm thầm đổi kiểu hàng loạt. Đặt database/JVM UTC khi triển khai mới; hiển thị múi giờ người dùng ở frontend. TIMESTAMP không tự mang thông tin múi giờ.
- JSON text được service parse/validate; v1 chưa có GIN JSONB hoặc ràng buộc JSON schema ở PostgreSQL. Chuyển sang JSONB là migration và thay đổi JDBC riêng, không chỉ sửa hình ERD.
- `search_text` lưu metadata không dấu. Index B-tree không giải quyết hiệu quả LIKE `%từ%` trên toàn văn truyện. Khi corpus lớn, đo EXPLAIN và cân nhắc pg_trgm hoặc full-text tiếng Việt theo cấu hình đã kiểm chứng.
- Chưa thêm pgvector, Redis hay Elasticsearch như thể chúng đã được triển khai. Embeddings hiện lưu vector_json + model/hash và được tính ở service.

## 10. Những giới hạn cấu trúc v1 cần biết

| Điểm hiện có | Quyết định v1 / hướng mở rộng có kiểm soát |
| --- | --- |
| stories.genre, user_interests.genre là tên | Một thể loại chính; chưa hỗ trợ bảng nối nhiều thể loại/thẻ. Khi mở rộng thêm story_taxonomy và chuyển code cùng migration |
| profile_details là JSON text | Dùng cho thuộc tính tùy chọn nhỏ; thuộc tính cần lọc/thống kê lớn sẽ tách cột rõ ràng |
| comments ở cấp story | Không tuyên bố có comment thread/chapter/like/attachment. Mở rộng bằng migration sau |
| notification_reads chỉ giữ cờ đã đọc | Thông báo tổng hợp ở v1; outbox/notifications bền vững là giai đoạn thêm sau |
| audit_events.target_id, account_key, block_id, event_key | Reference logic có kiểm tra service; không vẽ thành FK vật lý không tồn tại |
| session đăng nhập ở bộ nhớ backend | Không tạo bảng sessions giả. Muốn nhiều instance cần Spring Session/Redis hoặc JDBC session và cấu hình riêng |
| payout_attempts unique withdrawal_id | Một attempt/yêu cầu ở v1; nhiều lần thử phải có thiết kế tránh chi trùng trước khi nới UNIQUE |
| Foreign keys NO ACTION | Không xóa lịch sử có tham chiếu. Kế hoạch ẩn danh/xóa tài khoản cần nghiệp vụ và migration riêng |

Những mục này được công khai để phạm vi được hiểu đúng, không phải danh sách tính năng âm thầm thêm vào bản chốt. Chỉ thay cấu trúc sau khi có yêu cầu nghiệp vụ cụ thể và migration tương ứng.

## 11. Kiểm chứng bản chốt

- Đã chạy 17 migration trên PostgreSQL **17.12** độc lập tại cổng loopback thử nghiệm; không đổi H2/database của website đang chạy.
- Đã chạy SQL tổng trên một database PostgreSQL trống khác. Metadata bảng/cột/constraint/index hai cách **giống hệt nhau**; Flyway validate cả hai đều đạt.
- Đã kiểm tra ghi/đọc đúng văn bản tiếng Việt **300.000 ký tự, 370.000 byte UTF-8** trực tiếp qua TEXT trong transaction rồi rollback. Đây là thử sức chứa cột, không đi qua giới hạn 100.000 ký tự/chương của API.
- Đã thử FK chặn trỏ revision sang chương khác, tiến độ sang chương của truyện khác và CHECK chặn role ngoài USER/ADMIN.
- Đã kiểm tra SQL tổng bằng role owner không-superuser: tạo và sở hữu đủ 44 bảng gồm lịch sử Flyway, không cần quyền superuser/tạo role/tạo database ở tài khoản ứng dụng.
- Script tổng từ chối database không trống thay vì ghi đè. Không để lại user/story/chapter thử nghiệm; chỉ có 16 lock slot kỹ thuật và lịch sử Flyway.
- Bộ Core/SePay/Withdrawal/LiveEarnings H2 gồm 27 kiểm thử đã chạy lại sau sửa thứ tự seed. Thêm 5 kiểm thử hồi quy riêng cho hợp đồng DB, tổng 32 kiểm thử H2 đạt. Kết quả được tổng hợp trong `VALIDATION.json`.

## 12. Quy tắc thay đổi sau ngày chốt

Thêm yêu cầu mới → cập nhật use case/luồng dữ liệu → xác định bảng/cột/quan hệ thay đổi → tạo migration tiếp theo → kiểm tra dữ liệu cũ → chạy migration và test trên PostgreSQL → cập nhật SQL tổng, registry, ERD/class và từ điển dữ liệu trong cùng một thay đổi. Không chỉ sửa sơ đồ rồi để code/database dùng tên khác.
