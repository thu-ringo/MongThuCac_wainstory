# Từ điển dữ liệu PostgreSQL — Wain Story

**Chốt cấu trúc v1, ngày 10/12/2026:** 43 bảng nghiệp vụ, 299 cột, 66 khóa ngoại; thêm 1 bảng kỹ thuật `flyway_schema_history` do Flyway quản lý. Dữ liệu lấy từ PostgreSQL 17 sau khi chạy V1–V17, không suy đoán từ giao diện.

Các class dưới đây là mô hình thực thể thiết kế, không có nghĩa source đã khai báo 43 JPA Entity. Backend hiện dùng Spring JDBC/services/records. Trường class giữ tên cột để đối chiếu chính xác. `Long/Integer/Boolean` dùng wrapper để diễn đạt nullable; xem cột NULL mới là nguồn xác định.

Marker FK có thể là một phần của khóa ngoại ghép, không có nghĩa riêng cột đó tự tham chiếu độc lập. Ràng buộc PostgreSQL nguyên văn dưới mỗi bảng xác định đầy đủ cặp/nhóm cột. UNIQUE có thể được thực hiện bằng constraint hoặc unique index.

## Tài khoản và hồ sơ

### `app_users` → `AppUser`

Một tài khoản đăng nhập; USER có thể đọc và sáng tác, ADMIN quản trị. Không tạo trùng tài khoản độc giả/tác giả.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `email` | `CHARACTER VARYING(320)` | `String` | Không | UNIQUE | `—` | Địa chỉ email; chuẩn hóa tại service. |
| `password_hash` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Hash BCrypt, không phải mật khẩu rõ; tuyệt đối không giải mã để đăng nhập. |
| `display_name` | `CHARACTER VARYING(120)` | `String` | Không | — | `—` | Tên hiển thị. |
| `role` | `CHARACTER VARYING(20)` | `String` | Không | — | `'USER'::character varying` | Quyền kỹ thuật USER hoặc ADMIN; Tác giả là vai trò nghiệp vụ của USER. |
| `author_bio` | `TEXT` | `String` | Có | — | `—` | Giới thiệu bản thân/tác giả dạng văn bản. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `user_handle` | `CHARACTER VARYING(24)` | `String` | Có | UNIQUE | `—` | ID công khai duy nhất, đổi theo cooldown tại service. |
| `handle_changed_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Có | — | `—` | Lần thay đổi ID công khai gần nhất. |
| `avatar_url` | `CHARACTER VARYING(500)` | `String` | Có | — | `—` | Đường dẫn ảnh đại diện/preset, không chứa file ảnh. |
| `location` | `CHARACTER VARYING(80)` | `String` | Không | — | `''::character varying` | Nơi ở do người dùng khai báo. |
| `profile_version` | `INTEGER` | `Integer` | Không | — | `0` | Version optimistic locking của hồ sơ. |
| `profile_details` | `TEXT` | `String` | Không | — | `'{}'::text` | JSON dạng TEXT cho phone, birthDate, gender, coverPreset và liên kết mạng xã hội; service kiểm tra allowlist. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `app_users_email_key`: `UNIQUE (email)`.
- `app_users_pkey`: `PRIMARY KEY (id)`.
- `users_role_allowed`: `CHECK (((role)::text = ANY ((ARRAY['USER'::character varying, 'ADMIN'::character varying])::text[])))`.

**Index:**

- `app_users_email_key`: `CREATE UNIQUE INDEX app_users_email_key ON public.app_users USING btree (email)`.
- `app_users_pkey`: `CREATE UNIQUE INDEX app_users_pkey ON public.app_users USING btree (id)`.
- `idx_user_handle_unique`: `CREATE UNIQUE INDEX idx_user_handle_unique ON public.app_users USING btree (user_handle)`.

### `registration_challenges` → `RegistrationChallenge`

Yêu cầu đăng ký chờ OTP; chưa phải tài khoản. Chỉ giữ hash OTP và hash mật khẩu.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `email` | `CHARACTER VARYING(254)` | `String` | Không | — | `—` | Địa chỉ email; chuẩn hóa tại service. |
| `display_name` | `CHARACTER VARYING(120)` | `String` | Không | — | `—` | Tên hiển thị. |
| `password_hash` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Hash BCrypt, không phải mật khẩu rõ; tuyệt đối không giải mã để đăng nhập. |
| `otp_hash` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | Hash/HMAC OTP; không lưu mã OTP rõ. |
| `attempts` | `INTEGER` | `Integer` | Không | — | `0` | Số lần đã thử trong cửa sổ giới hạn. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `expires_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `—` | Hết hạn challenge hoặc lệnh chuyển khoản. |
| `consumed` | `BOOLEAN` | `Boolean` | Không | — | `false` | Đã dùng OTP để hoàn tất đăng ký. |
| `request_ip_hash` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | Hash định danh IP để giới hạn gửi OTP. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `registration_challenges_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `idx_registration_email_created`: `CREATE INDEX idx_registration_email_created ON public.registration_challenges USING btree (email, created_at)`.
- `idx_registration_ip_created`: `CREATE INDEX idx_registration_ip_created ON public.registration_challenges USING btree (request_ip_hash, created_at)`.
- `registration_challenges_pkey`: `CREATE UNIQUE INDEX registration_challenges_pkey ON public.registration_challenges USING btree (id)`.

### `login_limits` → `LoginLimit`

Bộ đếm chống thử đăng nhập, khóa bằng hash của định danh/IP.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `key_hash` | `CHARACTER VARYING(64)` | `String` | Không | PK | `—` | Khóa hash chống dò đăng nhập. |
| `window_start` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `—` | Bắt đầu cửa sổ giới hạn. |
| `attempts` | `INTEGER` | `Integer` | Không | — | `—` | Số lần đã thử trong cửa sổ giới hạn. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `login_limits_pkey`: `PRIMARY KEY (key_hash)`.

**Index:**

- `login_limits_pkey`: `CREATE UNIQUE INDEX login_limits_pkey ON public.login_limits USING btree (key_hash)`.

### `user_interests` → `UserInterest`

Các thể loại người dùng quan tâm; khóa ghép chống chọn trùng.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `genre` | `CHARACTER VARYING(50)` | `String` | Không | PK | `—` | Tên thể loại chính/sở thích; v1 tham chiếu logic danh mục, không FK catalog_taxonomy. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `user_interests_pkey`: `PRIMARY KEY (user_id, genre)`.
- `user_interests_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `user_interests_pkey`: `CREATE UNIQUE INDEX user_interests_pkey ON public.user_interests USING btree (user_id, genre)`.

### `avatar_assets` → `AvatarAsset`

Metadata ảnh đại diện đã chuẩn hóa; file ảnh nằm ngoài DB.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `owner_id` | `UUID` | `UUID` | Không | FK | `—` | Chủ sở hữu tài sản/tác phẩm; FK app_users. |
| `file_name` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Tên file đã chuẩn hóa, không phải toàn bộ nội dung file. |
| `width` | `INTEGER` | `Integer` | Không | — | `—` | Chiều rộng ảnh (pixel). |
| `height` | `INTEGER` | `Integer` | Không | — | `—` | Chiều cao ảnh (pixel). |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `avatar_assets_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES app_users(id)`.
- `avatar_assets_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `avatar_assets_pkey`: `CREATE UNIQUE INDEX avatar_assets_pkey ON public.avatar_assets USING btree (id)`.

## Truyện và nội dung chương

### `stories` → `Story`

Metadata tác phẩm, chủ sở hữu, thể loại chính và trạng thái. Không chứa toàn bộ văn bản các chương.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `slug` | `CHARACTER VARYING(220)` | `String` | Không | UNIQUE | `—` | Đường dẫn tác phẩm duy nhất. |
| `owner_id` | `UUID` | `UUID` | Không | FK | `—` | Chủ sở hữu tài sản/tác phẩm; FK app_users. |
| `title` | `CHARACTER VARYING(200)` | `String` | Không | — | `—` | Tiêu đề hiển thị. |
| `author_name` | `CHARACTER VARYING(120)` | `String` | Không | — | `—` | Bút danh/tên tác giả hiển thị, snapshot metadata; owner_id quyết định quyền sửa. |
| `synopsis` | `CHARACTER VARYING(2000)` | `String` | Không | — | `—` | Giới thiệu tác phẩm, không chứa thân chương. |
| `genre` | `CHARACTER VARYING(80)` | `String` | Không | — | `—` | Tên thể loại chính/sở thích; v1 tham chiếu logic danh mục, không FK catalog_taxonomy. |
| `cover_url` | `CHARACTER VARYING(300)` | `String` | Không | — | `—` | Đường dẫn bìa hoặc ảnh tham chiếu. |
| `status` | `CHARACTER VARYING(20)` | `String` | Không | — | `—` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `monetized` | `BOOLEAN` | `Boolean` | Không | — | `false` | Tác phẩm bật cấu hình chương trả xu. |
| `source_url` | `CHARACTER VARYING(800)` | `String` | Có | — | `—` | Nguồn tham chiếu khi nhập nội dung được phép. |
| `attribution` | `TEXT` | `String` | Có | — | `—` | Thông tin tác giả/nguồn/quyền sử dụng. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm cập nhật gần nhất. |
| `search_text` | `CHARACTER VARYING(500)` | `String` | Có | — | `—` | Metadata tìm kiếm đã chuẩn hóa không dấu; không lưu toàn bộ thân truyện. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `stories_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES app_users(id)`.
- `stories_pkey`: `PRIMARY KEY (id)`.
- `stories_slug_key`: `UNIQUE (slug)`.

**Index:**

- `idx_stories_owner_updated`: `CREATE INDEX idx_stories_owner_updated ON public.stories USING btree (owner_id, updated_at, id)`.
- `idx_stories_published_updated`: `CREATE INDEX idx_stories_published_updated ON public.stories USING btree (status, updated_at, id)`.
- `stories_pkey`: `CREATE UNIQUE INDEX stories_pkey ON public.stories USING btree (id)`.
- `stories_slug_key`: `CREATE UNIQUE INDEX stories_slug_key ON public.stories USING btree (slug)`.
- `stories_status_updated`: `CREATE INDEX stories_status_updated ON public.stories USING btree (status, updated_at)`.

### `cover_assets` → `CoverAsset`

Metadata bìa sách đã upload; file/object storage lưu ảnh thực tế.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `owner_id` | `UUID` | `UUID` | Không | FK | `—` | Chủ sở hữu tài sản/tác phẩm; FK app_users. |
| `file_name` | `CHARACTER VARYING(100)` | `String` | Không | UNIQUE | `—` | Tên file đã chuẩn hóa, không phải toàn bộ nội dung file. |
| `width` | `INTEGER` | `Integer` | Không | — | `—` | Chiều rộng ảnh (pixel). |
| `height` | `INTEGER` | `Integer` | Không | — | `—` | Chiều cao ảnh (pixel). |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `cover_assets_file_name_key`: `UNIQUE (file_name)`.
- `cover_assets_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES app_users(id)`.
- `cover_assets_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `cover_assets_file_name_key`: `CREATE UNIQUE INDEX cover_assets_file_name_key ON public.cover_assets USING btree (file_name)`.
- `cover_assets_pkey`: `CREATE UNIQUE INDEX cover_assets_pkey ON public.cover_assets USING btree (id)`.

### `chapters` → `Chapter`

Metadata một chương và bản nháp hiện tại; con trỏ tới phiên bản đã xuất bản. Bản nháp không ghi đè bản công bố.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK, FK | `—` | Định danh UUID của bản ghi. |
| `story_id` | `UUID` | `UUID` | Không | FK | `—` | Tác phẩm cha; FK stories. |
| `sequence` | `INTEGER` | `Integer` | Không | — | `—` | Thứ tự chương, duy nhất trong một truyện. |
| `title` | `CHARACTER VARYING(200)` | `String` | Không | — | `—` | Tiêu đề hiển thị. |
| `status` | `CHARACTER VARYING(24)` | `String` | Không | — | `'DRAFT'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `review_status` | `CHARACTER VARYING(24)` | `String` | Không | — | `'DRAFT'::character varying` | Trạng thái bản nháp trong quy trình duyệt, tách khỏi trạng thái công bố chương. |
| `policy` | `CHARACTER VARYING(20)` | `String` | Không | — | `'MEMBER_FREE'::character varying` | PUBLIC_PREVIEW / MEMBER_FREE / COIN, kiểm tra quyền tại service. |
| `coin_price` | `INTEGER` | `Integer` | Không | — | `0` | Giá mở chương, v1 từ 0 đến 2 xu; snapshot giá đã trả nằm chapter_unlocks. |
| `published_revision` | `UUID` | `UUID` | Có | FK | `—` | ID phiên bản công bố hiện hành; NULL khi chưa xuất bản; V17 ép đúng chương. |
| `draft_html` | `TEXT` | `String` | Không | — | `—` | Nội dung HTML bản nháp đang sửa, TEXT. |
| `draft_version` | `INTEGER` | `Integer` | Không | — | `0` | Số phiên bản chống ghi đè khi lưu bản nháp/gửi duyệt. |
| `review_note` | `CHARACTER VARYING(2000)` | `String` | Có | — | `—` | Nhận xét tóm tắt ở chương; chi tiết nằm review_comments. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm cập nhật gần nhất. |
| `draft_title` | `CHARACTER VARYING(200)` | `String` | Có | — | `—` | Tiêu đề bản nháp; chưa duyệt không ghi đè title đang công bố. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `chapters_coin_price_check`: `CHECK (((coin_price >= 0) AND (coin_price <= 2)))`.
- `chapters_pkey`: `PRIMARY KEY (id)`.
- `chapters_published_revision_same_chapter`: `FOREIGN KEY (id, published_revision) REFERENCES chapter_revisions(chapter_id, id)`.
- `chapters_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `chapters_story_id_sequence_key`: `UNIQUE (story_id, sequence)`.
- `chapters_story_identity`: `UNIQUE (story_id, id)`.

**Index:**

- `chapters_pkey`: `CREATE UNIQUE INDEX chapters_pkey ON public.chapters USING btree (id)`.
- `chapters_story_id_sequence_key`: `CREATE UNIQUE INDEX chapters_story_id_sequence_key ON public.chapters USING btree (story_id, sequence)`.
- `chapters_story_identity`: `CREATE UNIQUE INDEX chapters_story_identity ON public.chapters USING btree (story_id, id)`.
- `idx_chapters_story_status_sequence`: `CREATE INDEX idx_chapters_story_status_sequence ON public.chapters USING btree (story_id, status, sequence)`.

### `chapter_revisions` → `ChapterRevision`

Các phiên bản công bố bất biến: HTML đã làm sạch và block văn bản để đọc. Nhiều phiên bản thuộc một chương.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `html_body` | `TEXT` | `String` | Không | — | `—` | HTML snapshot đã làm sạch; TEXT. |
| `blocks_json` | `TEXT` | `String` | Không | — | `—` | JSON array [{id,type,text}] lưu dưới TEXT, không phải kiểu JSONB ở v1. |
| `char_count` | `INTEGER` | `Integer` | Không | — | `—` | Số Unicode code point của nội dung text; app giới hạn 100.000/chương. |
| `checksum` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | SHA-256 nội dung để kiểm tra nhất quán; không thay thế quyền truy cập. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `chapter_revisions_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `chapter_revisions_pkey`: `PRIMARY KEY (id)`.
- `revisions_chapter_identity`: `UNIQUE (chapter_id, id)`.

**Index:**

- `chapter_revisions_pkey`: `CREATE UNIQUE INDEX chapter_revisions_pkey ON public.chapter_revisions USING btree (id)`.
- `idx_revisions_chapter_time`: `CREATE INDEX idx_revisions_chapter_time ON public.chapter_revisions USING btree (chapter_id, created_at, id)`.
- `revisions_chapter_identity`: `CREATE UNIQUE INDEX revisions_chapter_identity ON public.chapter_revisions USING btree (chapter_id, id)`.

### `author_story_notes` → `AuthorStoryNotes`

Nhân vật và ghi chú riêng của tác giả ở cấp tác phẩm, khác ghi chú cá nhân của độc giả.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `characters_text` | `TEXT` | `String` | Không | — | `''::text` | Ghi chép nhân vật của tác giả, TEXT. |
| `private_notes` | `TEXT` | `String` | Không | — | `''::text` | Ghi chú tác giả riêng cho tác phẩm, TEXT. |
| `version` | `INTEGER` | `Integer` | Không | — | `0` | Số phiên bản optimistic locking hoặc phiên bản danh mục. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `author_story_notes_pkey`: `PRIMARY KEY (story_id)`.
- `author_story_notes_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.

**Index:**

- `author_story_notes_pkey`: `CREATE UNIQUE INDEX author_story_notes_pkey ON public.author_story_notes USING btree (story_id)`.

### `catalog_taxonomy` → `CatalogTaxonomy`

Danh mục quản trị thể loại/thẻ. V1 stories.genre lưu tên thể loại chính; chưa có quan hệ nhiều thể loại/thẻ gắn vào một truyện.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `kind` | `CHARACTER VARYING(10)` | `String` | Không | — | `—` | Loại nghiệp vụ/danh mục/bút toán theo từng bảng. |
| `name` | `CHARACTER VARYING(80)` | `String` | Không | — | `—` | Tên danh mục hoặc model. |
| `description` | `CHARACTER VARYING(1000)` | `String` | Không | — | `''::character varying` | Mô tả nghiệp vụ hiển thị. |
| `icon` | `CHARACTER VARYING(20)` | `String` | Không | — | `'book'::character varying` | Mã icon danh mục. |
| `color` | `CHARACTER VARYING(7)` | `String` | Không | — | `'#895685'::character varying` | Màu highlight/mã màu hiển thị. |
| `version` | `INTEGER` | `Integer` | Không | — | `1` | Số phiên bản optimistic locking hoặc phiên bản danh mục. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `catalog_taxonomy_kind_name_key`: `UNIQUE (kind, name)`.
- `catalog_taxonomy_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `catalog_taxonomy_kind_name_key`: `CREATE UNIQUE INDEX catalog_taxonomy_kind_name_key ON public.catalog_taxonomy USING btree (kind, name)`.
- `catalog_taxonomy_pkey`: `CREATE UNIQUE INDEX catalog_taxonomy_pkey ON public.catalog_taxonomy USING btree (id)`.

## Kiểm duyệt và phản hồi

### `review_rounds` → `ReviewRound`

Snapshot bất biến mỗi lần gửi duyệt; chụp draft_version, title, html và checksum.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `round_number` | `INTEGER` | `Integer` | Không | — | `—` | Số vòng gửi duyệt, duy nhất trong chương. |
| `draft_version` | `INTEGER` | `Integer` | Không | — | `—` | Số phiên bản chống ghi đè khi lưu bản nháp/gửi duyệt. |
| `title` | `CHARACTER VARYING(200)` | `String` | Không | — | `—` | Tiêu đề hiển thị. |
| `html_body` | `TEXT` | `String` | Không | — | `—` | HTML snapshot đã làm sạch; TEXT. |
| `blocks_json` | `TEXT` | `String` | Không | — | `—` | JSON array [{id,type,text}] lưu dưới TEXT, không phải kiểu JSONB ở v1. |
| `checksum` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | SHA-256 nội dung để kiểm tra nhất quán; không thay thế quyền truy cập. |
| `status` | `CHARACTER VARYING(30)` | `String` | Không | — | `'SUBMITTED'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `summary` | `CHARACTER VARYING(2000)` | `String` | Có | — | `—` | Kết luận nhận xét của người duyệt. |
| `reviewer_id` | `UUID` | `UUID` | Có | FK | `—` | Quản trị viên duyệt/nhận xét; quyền ADMIN kiểm tra tại service. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `decided_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Có | — | `—` | Thời điểm chấp thuận hoặc yêu cầu chỉnh sửa. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `review_rounds_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `review_rounds_chapter_id_round_number_key`: `UNIQUE (chapter_id, round_number)`.
- `review_rounds_pkey`: `PRIMARY KEY (id)`.
- `review_rounds_reviewer_id_fkey`: `FOREIGN KEY (reviewer_id) REFERENCES app_users(id)`.

**Index:**

- `review_rounds_chapter_id_round_number_key`: `CREATE UNIQUE INDEX review_rounds_chapter_id_round_number_key ON public.review_rounds USING btree (chapter_id, round_number)`.
- `review_rounds_chapter_time`: `CREATE INDEX review_rounds_chapter_time ON public.review_rounds USING btree (chapter_id, created_at)`.
- `review_rounds_pkey`: `CREATE UNIQUE INDEX review_rounds_pkey ON public.review_rounds USING btree (id)`.

### `review_comments` → `ReviewComment`

Highlight/nhận xét quản trị gắn snapshot của một vòng duyệt; lưu câu trả lời và trạng thái đã xử lý của tác giả.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `round_id` | `UUID` | `UUID` | Không | FK | `—` | Vòng duyệt chứa nhận xét; FK review_rounds. |
| `reviewer_id` | `UUID` | `UUID` | Không | FK | `—` | Quản trị viên duyệt/nhận xét; quyền ADMIN kiểm tra tại service. |
| `anchors_json` | `TEXT` | `String` | Không | — | `—` | Các anchor {blockId,start,end,quote}; JSON dưới TEXT. Offset UTF-16 khớp DOM/Java, gắn snapshot/revision. |
| `body` | `CHARACTER VARYING(1500)` | `String` | Không | — | `—` | Nội dung bình luận/phản hồi/yêu cầu hỗ trợ; giới hạn tại schema. |
| `color` | `CHARACTER VARYING(12)` | `String` | Không | — | `—` | Màu highlight/mã màu hiển thị. |
| `author_reply` | `CHARACTER VARYING(1500)` | `String` | Không | — | `''::character varying` | Phản hồi của tác giả cho nhận xét quản trị. |
| `addressed` | `BOOLEAN` | `Boolean` | Không | — | `false` | Tác giả đánh dấu đã xử lý nhận xét, không có nghĩa quản trị đã duyệt. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `review_comments_pkey`: `PRIMARY KEY (id)`.
- `review_comments_reviewer_id_fkey`: `FOREIGN KEY (reviewer_id) REFERENCES app_users(id)`.
- `review_comments_round_id_fkey`: `FOREIGN KEY (round_id) REFERENCES review_rounds(id)`.

**Index:**

- `review_comments_pkey`: `CREATE UNIQUE INDEX review_comments_pkey ON public.review_comments USING btree (id)`.
- `review_comments_round`: `CREATE INDEX review_comments_round ON public.review_comments USING btree (round_id, created_at)`.

## Thư viện và cộng đồng

### `library_items` → `LibraryItem`

Tác phẩm được lưu vào thư viện cá nhân.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `library_items_pkey`: `PRIMARY KEY (user_id, story_id)`.
- `library_items_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `library_items_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `idx_library_story`: `CREATE INDEX idx_library_story ON public.library_items USING btree (story_id)`.
- `library_items_pkey`: `CREATE UNIQUE INDEX library_items_pkey ON public.library_items USING btree (user_id, story_id)`.

### `reading_progress` → `ReadingProgress`

Vị trí đọc mới nhất của một người trong một truyện; có version chống ghi đè giữa thiết bị.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `block_id` | `CHARACTER VARYING(140)` | `String` | Có | — | `—` | Block trong phiên bản đọc; reference logic, không FK vì blocks nằm JSON text. |
| `version` | `INTEGER` | `Integer` | Không | — | `—` | Số phiên bản optimistic locking hoặc phiên bản danh mục. |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm cập nhật gần nhất. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `progress_chapter_same_story`: `FOREIGN KEY (story_id, chapter_id) REFERENCES chapters(story_id, id)`.
- `reading_progress_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `reading_progress_pkey`: `PRIMARY KEY (user_id, story_id)`.
- `reading_progress_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `reading_progress_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `reading_progress_pkey`: `CREATE UNIQUE INDEX reading_progress_pkey ON public.reading_progress USING btree (user_id, story_id)`.

### `annotations` → `LegacyAnnotation`

Dữ liệu ghi chú độc giả cũ, giữ để tương thích. Giao diện tạo/hiển thị ghi chú cá nhân trên trang đọc đã bỏ theo yêu cầu; không xóa lịch sử.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `revision_id` | `UUID` | `UUID` | Không | FK | `—` | Phiên bản công bố liên quan; FK chapter_revisions. |
| `anchors_json` | `TEXT` | `String` | Không | — | `—` | Các anchor {blockId,start,end,quote}; JSON dưới TEXT. Offset UTF-16 khớp DOM/Java, gắn snapshot/revision. |
| `note` | `TEXT` | `String` | Không | — | `—` | Ghi chú độc giả cũ, TEXT. |
| `color` | `CHARACTER VARYING(20)` | `String` | Không | — | `—` | Màu highlight/mã màu hiển thị. |
| `mutation_id` | `UUID` | `UUID` | Không | — | `—` | Idempotency UUID cho đồng bộ ghi chú cũ. |
| `deleted` | `BOOLEAN` | `Boolean` | Không | — | `false` | Cờ xóa mềm dữ liệu ghi chú cũ. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `annotations_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `annotations_pkey`: `PRIMARY KEY (id)`.
- `annotations_revision_id_fkey`: `FOREIGN KEY (revision_id) REFERENCES chapter_revisions(id)`.
- `annotations_revision_same_chapter`: `FOREIGN KEY (chapter_id, revision_id) REFERENCES chapter_revisions(chapter_id, id)`.
- `annotations_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.
- `annotations_user_id_mutation_id_key`: `UNIQUE (user_id, mutation_id)`.

**Index:**

- `annotations_pkey`: `CREATE UNIQUE INDEX annotations_pkey ON public.annotations USING btree (id)`.
- `annotations_user_chapter`: `CREATE INDEX annotations_user_chapter ON public.annotations USING btree (user_id, chapter_id)`.
- `annotations_user_id_mutation_id_key`: `CREATE UNIQUE INDEX annotations_user_id_mutation_id_key ON public.annotations USING btree (user_id, mutation_id)`.

### `comments` → `StoryComment`

Bình luận về tác phẩm; v1 chưa có parent_id, chương riêng, lượt thích và tệp đính kèm.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Không | FK | `—` | Tác phẩm cha; FK stories. |
| `body` | `CHARACTER VARYING(2000)` | `String` | Không | — | `—` | Nội dung bình luận/phản hồi/yêu cầu hỗ trợ; giới hạn tại schema. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `comments_pkey`: `PRIMARY KEY (id)`.
- `comments_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `comments_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `comments_pkey`: `CREATE UNIQUE INDEX comments_pkey ON public.comments USING btree (id)`.
- `idx_comments_story_time`: `CREATE INDEX idx_comments_story_time ON public.comments USING btree (story_id, created_at, id)`.

### `author_follows` → `AuthorFollow`

Người dùng theo dõi tác giả; hai cột cùng tham chiếu app_users nhưng khác vai trò quan hệ.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `author_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác giả nhận thu nhập/được theo dõi; FK app_users. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `author_follows_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_users(id)`.
- `author_follows_pkey`: `PRIMARY KEY (user_id, author_id)`.
- `author_follows_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `author_follows_pkey`: `CREATE UNIQUE INDEX author_follows_pkey ON public.author_follows USING btree (user_id, author_id)`.
- `idx_author_follows_author`: `CREATE INDEX idx_author_follows_author ON public.author_follows USING btree (author_id)`.

### `notification_reads` → `NotificationRead`

Trạng thái đã đọc theo event_key. Nội dung thông báo được tổng hợp; đây không phải bảng lưu đầy đủ một notification.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `event_key` | `CHARACTER VARYING(180)` | `String` | Không | PK | `—` | Khóa logic thông báo được tổng hợp, chưa có bảng notifications. |
| `read_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm người dùng đánh dấu đã đọc. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `notification_reads_pkey`: `PRIMARY KEY (user_id, event_key)`.
- `notification_reads_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `notification_reads_pkey`: `CREATE UNIQUE INDEX notification_reads_pkey ON public.notification_reads USING btree (user_id, event_key)`.

### `favorite_stories` → `FavoriteStory`

Đánh dấu yêu thích tác phẩm; khác lưu thư viện.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `favorite_stories_pkey`: `PRIMARY KEY (user_id, story_id)`.
- `favorite_stories_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `favorite_stories_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `favorite_stories_pkey`: `CREATE UNIQUE INDEX favorite_stories_pkey ON public.favorite_stories USING btree (user_id, story_id)`.
- `idx_favorites_story`: `CREATE INDEX idx_favorites_story ON public.favorite_stories USING btree (story_id)`.

### `support_tickets` → `SupportTicket`

Yêu cầu hỗ trợ có người gửi, chủ đề, loại và trạng thái; v1 chưa có attachment table.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `subject` | `CHARACTER VARYING(180)` | `String` | Không | — | `—` | Tiêu đề yêu cầu hỗ trợ. |
| `body` | `CHARACTER VARYING(1000)` | `String` | Không | — | `—` | Nội dung bình luận/phản hồi/yêu cầu hỗ trợ; giới hạn tại schema. |
| `category` | `CHARACTER VARYING(40)` | `String` | Không | — | `—` | Nhóm hỗ trợ. |
| `status` | `CHARACTER VARYING(30)` | `String` | Không | — | `'OPEN'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `support_tickets_pkey`: `PRIMARY KEY (id)`.
- `support_tickets_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `idx_support_user_time`: `CREATE INDEX idx_support_user_time ON public.support_tickets USING btree (user_id, created_at, id)`.
- `support_tickets_pkey`: `CREATE UNIQUE INDEX support_tickets_pkey ON public.support_tickets USING btree (id)`.

### `story_ratings` → `StoryRating`

Một đánh giá 1–5 sao trên mỗi cặp người dùng/tác phẩm.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `stars` | `INTEGER` | `Integer` | Không | — | `—` | Số sao nguyên 1–5. |
| `updated_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm cập nhật gần nhất. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `story_ratings_pkey`: `PRIMARY KEY (user_id, story_id)`.
- `story_ratings_stars_check`: `CHECK (((stars >= 1) AND (stars <= 5)))`.
- `story_ratings_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `story_ratings_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `story_ratings_pkey`: `CREATE UNIQUE INDEX story_ratings_pkey ON public.story_ratings USING btree (user_id, story_id)`.

## Nạp xu và mở chương

### `wallets` → `ReaderWallet`

Ví xu tiêu dùng của độc giả; cash_balance_coins là phần xu có nguồn tiền thật, không phải ví thu nhập tác giả.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `balance` | `BIGINT` | `Long` | Không | — | `0` | Tổng xu tiêu dùng còn lại, không âm. |
| `cash_balance_coins` | `BIGINT` | `Long` | Không | — | `0` | Phần balance có nguồn nạp tiền thật; không lớn hơn balance. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `wallets_balance_check`: `CHECK ((balance >= 0))`.
- `wallets_check`: `CHECK (((cash_balance_coins >= 0) AND (cash_balance_coins <= balance)))`.
- `wallets_pkey`: `PRIMARY KEY (user_id)`.
- `wallets_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `wallets_pkey`: `CREATE UNIQUE INDEX wallets_pkey ON public.wallets USING btree (user_id)`.

### `topup_orders` → `TopupOrder`

Đơn nạp QR; chụp gói, số tiền, số xu, nhà cung cấp và tài khoản nhận tại lúc đặt đơn.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `package_id` | `CHARACTER VARYING(30)` | `String` | Không | — | `—` | Mã gói nạp ở lúc mua; v1 định nghĩa gói ở service, không có bảng package. |
| `amount_vnd` | `BIGINT` | `Long` | Không | — | `—` | Số tiền VNĐ nguyên của đơn nạp/yêu cầu rút/callback. |
| `coins` | `BIGINT` | `Long` | Không | — | `—` | Số xu nhận theo gói được chụp khi tạo đơn. |
| `status` | `CHARACTER VARYING(24)` | `String` | Không | — | `'PENDING'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `idempotency_key` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Khóa chống gửi lặp từ client; unique theo người dùng. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `provider` | `CHARACTER VARYING(12)` | `String` | Không | — | `'MOCK'::character varying` | MOCK/SEPAY hoặc mã nhà cung cấp. |
| `transfer_code` | `CHARACTER VARYING(50)` | `String` | Có | UNIQUE | `—` | Nội dung chuyển khoản duy nhất để khớp đơn. |
| `expires_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Có | — | `—` | Hết hạn challenge hoặc lệnh chuyển khoản. |
| `recipient_account` | `CHARACTER VARYING(30)` | `String` | Có | — | `—` | Tài khoản nền tảng nhận tiền nạp theo snapshot của đơn. |
| `recipient_bank` | `CHARACTER VARYING(40)` | `String` | Có | — | `—` | Mã ngân hàng nhận nạp. |
| `recipient_name` | `CHARACTER VARYING(120)` | `String` | Có | — | `—` | Tên người nhận nạp tại lúc đặt đơn. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `topup_orders_pkey`: `PRIMARY KEY (id)`.
- `topup_orders_transfer_code_key`: `UNIQUE (transfer_code)`.
- `topup_orders_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.
- `topup_orders_user_id_idempotency_key_key`: `UNIQUE (user_id, idempotency_key)`.

**Index:**

- `topup_orders_pkey`: `CREATE UNIQUE INDEX topup_orders_pkey ON public.topup_orders USING btree (id)`.
- `topup_orders_transfer_code_key`: `CREATE UNIQUE INDEX topup_orders_transfer_code_key ON public.topup_orders USING btree (transfer_code)`.
- `topup_orders_user_id_idempotency_key_key`: `CREATE UNIQUE INDEX topup_orders_user_id_idempotency_key_key ON public.topup_orders USING btree (user_id, idempotency_key)`.

### `ledger_transactions` → `CoinLedgerTransaction`

Đầu giao dịch sổ xu: cộng/trừ, số dư sau giao dịch và reference_key chống ghi trùng.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `kind` | `CHARACTER VARYING(24)` | `String` | Không | — | `—` | Loại nghiệp vụ/danh mục/bút toán theo từng bảng. |
| `coin_delta` | `BIGINT` | `Long` | Không | — | `—` | Biến động xu của người dùng. |
| `balance_after` | `BIGINT` | `Long` | Không | — | `—` | Số dư xu sau giao dịch. |
| `reference_key` | `CHARACTER VARYING(250)` | `String` | Không | UNIQUE | `—` | Khóa idempotency của bút toán nghiệp vụ. |
| `description` | `CHARACTER VARYING(300)` | `String` | Không | — | `—` | Mô tả nghiệp vụ hiển thị. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `ledger_transactions_pkey`: `PRIMARY KEY (id)`.
- `ledger_transactions_reference_key_key`: `UNIQUE (reference_key)`.
- `ledger_transactions_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `ledger_transactions_pkey`: `CREATE UNIQUE INDEX ledger_transactions_pkey ON public.ledger_transactions USING btree (id)`.
- `ledger_transactions_reference_key_key`: `CREATE UNIQUE INDEX ledger_transactions_reference_key_key ON public.ledger_transactions USING btree (reference_key)`.
- `ledger_user_time`: `CREATE INDEX ledger_user_time ON public.ledger_transactions USING btree (user_id, created_at)`.

### `ledger_entries` → `CoinLedgerEntry`

Các dòng bút toán xu đối ứng của một ledger transaction. Tổng signed_amount phải bằng 0 ở cấp transaction.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `transaction_id` | `UUID` | `UUID` | Không | FK | `—` | FK đầu bút toán ở ledger; riêng webhook là mã giao dịch từ nhà cung cấp. |
| `account_key` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Khóa tài khoản sổ cái dạng chuỗi; không FK app_users, có thể là tài khoản nền tảng. |
| `signed_amount` | `BIGINT` | `Long` | Không | — | `—` | Số xu có dấu của một dòng bút toán. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `ledger_entries_pkey`: `PRIMARY KEY (id)`.
- `ledger_entries_transaction_id_fkey`: `FOREIGN KEY (transaction_id) REFERENCES ledger_transactions(id)`.

**Index:**

- `ledger_entries_pkey`: `CREATE UNIQUE INDEX ledger_entries_pkey ON public.ledger_entries USING btree (id)`.

### `chapter_unlocks` → `ChapterUnlock`

Quyền đọc chương đã mua, liên kết giao dịch trừ xu. Mỗi người chỉ trả tiền một lần cho cùng chương.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `ledger_transaction_id` | `UUID` | `UUID` | Không | FK | `—` | Giao dịch đã trừ xu để cấp quyền đọc. |
| `price_paid` | `BIGINT` | `Long` | Không | — | `—` | Số xu thực đã trả tại thời điểm mở khóa. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `chapter_unlocks_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `chapter_unlocks_ledger_transaction_id_fkey`: `FOREIGN KEY (ledger_transaction_id) REFERENCES ledger_transactions(id)`.
- `chapter_unlocks_pkey`: `PRIMARY KEY (id)`.
- `chapter_unlocks_user_id_chapter_id_key`: `UNIQUE (user_id, chapter_id)`.
- `chapter_unlocks_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `chapter_unlocks_pkey`: `CREATE UNIQUE INDEX chapter_unlocks_pkey ON public.chapter_unlocks USING btree (id)`.
- `chapter_unlocks_user_id_chapter_id_key`: `CREATE UNIQUE INDEX chapter_unlocks_user_id_chapter_id_key ON public.chapter_unlocks USING btree (user_id, chapter_id)`.
- `idx_unlocks_chapter`: `CREATE INDEX idx_unlocks_chapter ON public.chapter_unlocks USING btree (chapter_id)`.

### `payment_webhook_receipts` → `PaymentWebhookReceipt`

Biên nhận callback SePay/mock, chống xử lý trùng theo provider + transaction_id và lưu kết quả đối soát.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `provider` | `CHARACTER VARYING(20)` | `String` | Không | PK | `—` | MOCK/SEPAY hoặc mã nhà cung cấp. |
| `transaction_id` | `CHARACTER VARYING(100)` | `String` | Không | PK | `—` | FK đầu bút toán ở ledger; riêng webhook là mã giao dịch từ nhà cung cấp. |
| `fingerprint` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | Hash callback chuẩn hóa để phát hiện payload khác nhưng cùng mã giao dịch. |
| `order_id` | `UUID` | `UUID` | Có | FK | `—` | Đơn nạp khớp được; NULL nếu callback chưa khớp/không hợp lệ. |
| `amount_vnd` | `BIGINT` | `Long` | Không | — | `—` | Số tiền VNĐ nguyên của đơn nạp/yêu cầu rút/callback. |
| `bank_reference` | `CHARACTER VARYING(180)` | `String` | Có | UNIQUE | `—` | Mã tham chiếu ngân hàng duy nhất nếu có. |
| `result` | `CHARACTER VARYING(40)` | `String` | Không | — | `—` | Kết quả xử lý callback/đối soát. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `payment_webhook_receipts_bank_reference_key`: `UNIQUE (bank_reference)`.
- `payment_webhook_receipts_order_id_fkey`: `FOREIGN KEY (order_id) REFERENCES topup_orders(id)`.
- `payment_webhook_receipts_pkey`: `PRIMARY KEY (provider, transaction_id)`.

**Index:**

- `payment_webhook_receipts_bank_reference_key`: `CREATE UNIQUE INDEX payment_webhook_receipts_bank_reference_key ON public.payment_webhook_receipts USING btree (bank_reference)`.
- `payment_webhook_receipts_pkey`: `CREATE UNIQUE INDEX payment_webhook_receipts_pkey ON public.payment_webhook_receipts USING btree (provider, transaction_id)`.

### `payment_webhook_locks` → `PaymentWebhookLock`

16 slot khóa kỹ thuật chống tranh chấp callback. Không phải gói nạp hoặc giao dịch nghiệp vụ.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `INTEGER` | `Integer` | Không | PK | `—` | Định danh UUID của bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `payment_webhook_locks_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `payment_webhook_locks_pkey`: `CREATE UNIQUE INDEX payment_webhook_locks_pkey ON public.payment_webhook_locks USING btree (id)`.

## Thu nhập và rút tiền

### `author_wallets` → `AuthorWallet`

Số dư thu nhập VNĐ của tác giả, tách DEMO/LIVE và khả dụng/đang giữ/đã trả.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Người dùng liên quan; FK app_users. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | PK | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `available_vnd` | `BIGINT` | `Long` | Không | — | `0` | Thu nhập VNĐ khả dụng được quyền yêu cầu rút. |
| `reserved_vnd` | `BIGINT` | `Long` | Không | — | `0` | Thu nhập đang giữ cho các yêu cầu rút chưa kết thúc. |
| `total_paid_vnd` | `BIGINT` | `Long` | Không | — | `0` | Tổng VNĐ đã xác nhận chi trả. |
| `version` | `BIGINT` | `Long` | Không | — | `0` | Số phiên bản optimistic locking hoặc phiên bản danh mục. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `author_wallets_available_vnd_check`: `CHECK ((available_vnd >= 0))`.
- `author_wallets_environment_check`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `author_wallets_pkey`: `PRIMARY KEY (user_id, environment)`.
- `author_wallets_reserved_vnd_check`: `CHECK ((reserved_vnd >= 0))`.
- `author_wallets_total_paid_vnd_check`: `CHECK ((total_paid_vnd >= 0))`.
- `author_wallets_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `author_wallets_pkey`: `CREATE UNIQUE INDEX author_wallets_pkey ON public.author_wallets USING btree (user_id, environment)`.

### `author_earnings` → `AuthorEarning`

Một lần phân chia doanh thu từ một unlock; lưu tỷ giá và tỷ lệ 70/30 tại thời điểm giao dịch.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `unlock_id` | `UUID` | `UUID` | Không | FK, UNIQUE | `—` | Lần mua chương tạo doanh thu; unique, không ghi doanh thu hai lần. |
| `author_id` | `UUID` | `UUID` | Không | FK | `—` | Tác giả nhận thu nhập/được theo dõi; FK app_users. |
| `chapter_id` | `UUID` | `UUID` | Không | FK | `—` | Chương liên quan; FK chapters. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | — | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `coins_spent` | `BIGINT` | `Long` | Không | — | `—` | Xu đã chi cho lần mua chương. |
| `coin_value_vnd` | `BIGINT` | `Long` | Không | — | `—` | Tỷ giá snapshot: 1 xu = 1.000 VNĐ. |
| `gross_vnd` | `BIGINT` | `Long` | Không | — | `—` | Doanh thu gộp = coins_spent × coin_value_vnd. |
| `author_rate_bp` | `INTEGER` | `Integer` | Không | — | `—` | Tỷ lệ tác giả: 7000 basis point = 70%. |
| `platform_rate_bp` | `INTEGER` | `Integer` | Không | — | `—` | Tỷ lệ nền tảng: 3000 basis point = 30%. |
| `author_vnd` | `BIGINT` | `Long` | Không | — | `—` | Phần thu nhập tác giả, VNĐ nguyên. |
| `platform_vnd` | `BIGINT` | `Long` | Không | — | `—` | Phần doanh thu nền tảng, VNĐ nguyên. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `author_earnings_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_users(id)`.
- `author_earnings_author_rate_bp_check`: `CHECK ((author_rate_bp = 7000))`.
- `author_earnings_author_vnd_check`: `CHECK ((author_vnd > 0))`.
- `author_earnings_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `author_earnings_check`: `CHECK ((gross_vnd = (author_vnd + platform_vnd)))`.
- `author_earnings_check1`: `CHECK ((gross_vnd = (coins_spent * coin_value_vnd)))`.
- `author_earnings_coin_value_vnd_check`: `CHECK ((coin_value_vnd = 1000))`.
- `author_earnings_coins_spent_check`: `CHECK ((coins_spent > 0))`.
- `author_earnings_environment_check`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `author_earnings_gross_vnd_check`: `CHECK ((gross_vnd > 0))`.
- `author_earnings_pkey`: `PRIMARY KEY (id)`.
- `author_earnings_platform_rate_bp_check`: `CHECK ((platform_rate_bp = 3000))`.
- `author_earnings_platform_vnd_check`: `CHECK ((platform_vnd >= 0))`.
- `author_earnings_unlock_id_fkey`: `FOREIGN KEY (unlock_id) REFERENCES chapter_unlocks(id)`.
- `author_earnings_unlock_id_key`: `UNIQUE (unlock_id)`.

**Index:**

- `author_earnings_pkey`: `CREATE UNIQUE INDEX author_earnings_pkey ON public.author_earnings USING btree (id)`.
- `author_earnings_unlock_id_key`: `CREATE UNIQUE INDEX author_earnings_unlock_id_key ON public.author_earnings USING btree (unlock_id)`.
- `earnings_author_environment`: `CREATE INDEX earnings_author_environment ON public.author_earnings USING btree (author_id, environment, created_at, id)`.

### `earning_ledger_transactions` → `EarningLedgerTransaction`

Đầu bút toán thu nhập VNĐ: ghi nhận, giữ rút, giải phóng hoặc xác nhận chi.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `author_id` | `UUID` | `UUID` | Không | FK | `—` | Tác giả nhận thu nhập/được theo dõi; FK app_users. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | — | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `kind` | `CHARACTER VARYING(20)` | `String` | Không | — | `—` | Loại nghiệp vụ/danh mục/bút toán theo từng bảng. |
| `reference_key` | `CHARACTER VARYING(180)` | `String` | Không | UNIQUE | `—` | Khóa idempotency của bút toán nghiệp vụ. |
| `actor_id` | `UUID` | `UUID` | Có | FK | `—` | Người thực hiện thao tác; có thể rỗng với tác vụ hệ thống. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `earning_ledger_environment_allowed`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `earning_ledger_transactions_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES app_users(id)`.
- `earning_ledger_transactions_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_users(id)`.
- `earning_ledger_transactions_pkey`: `PRIMARY KEY (id)`.
- `earning_ledger_transactions_reference_key_key`: `UNIQUE (reference_key)`.

**Index:**

- `earning_ledger_transactions_pkey`: `CREATE UNIQUE INDEX earning_ledger_transactions_pkey ON public.earning_ledger_transactions USING btree (id)`.
- `earning_ledger_transactions_reference_key_key`: `CREATE UNIQUE INDEX earning_ledger_transactions_reference_key_key ON public.earning_ledger_transactions USING btree (reference_key)`.

### `earning_ledger_entries` → `EarningLedgerEntry`

Các dòng bút toán VNĐ; tổng bằng 0 cho mỗi transaction. Không trộn với sổ xu.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `transaction_id` | `UUID` | `UUID` | Không | FK | `—` | FK đầu bút toán ở ledger; riêng webhook là mã giao dịch từ nhà cung cấp. |
| `account_key` | `CHARACTER VARYING(150)` | `String` | Không | — | `—` | Khóa tài khoản sổ cái dạng chuỗi; không FK app_users, có thể là tài khoản nền tảng. |
| `signed_amount_vnd` | `BIGINT` | `Long` | Không | — | `—` | VNĐ có dấu của một dòng bút toán thu nhập. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `earning_ledger_entries_pkey`: `PRIMARY KEY (id)`.
- `earning_ledger_entries_signed_amount_vnd_check`: `CHECK ((signed_amount_vnd <> 0))`.
- `earning_ledger_entries_transaction_id_fkey`: `FOREIGN KEY (transaction_id) REFERENCES earning_ledger_transactions(id)`.

**Index:**

- `earning_entries_transaction`: `CREATE INDEX earning_entries_transaction ON public.earning_ledger_entries USING btree (transaction_id)`.
- `earning_ledger_entries_pkey`: `CREATE UNIQUE INDEX earning_ledger_entries_pkey ON public.earning_ledger_entries USING btree (id)`.

### `author_bank_accounts` → `AuthorBankAccount`

Tài khoản nhận tiền của tác giả; số đầy đủ mã hóa, chỉ trả bản che số mặc định.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `author_id` | `UUID` | `UUID` | Không | FK | `—` | Tác giả nhận thu nhập/được theo dõi; FK app_users. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | — | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `bank_code` | `CHARACTER VARYING(40)` | `String` | Không | — | `—` | Mã ngân hàng nhận tiền của tác giả. |
| `holder_name` | `CHARACTER VARYING(160)` | `String` | Không | — | `—` | Họ tên chủ tài khoản nhận tiền. |
| `account_ciphertext` | `TEXT` | `String` | Không | — | `—` | Số tài khoản mã hóa AES-GCM; khóa mã hóa nằm ngoài DB. |
| `account_masked` | `CHARACTER VARYING(40)` | `String` | Không | — | `—` | Số tài khoản đã che để hiển thị. |
| `status` | `CHARACTER VARYING(20)` | `String` | Không | — | `'PENDING'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `verified_by` | `UUID` | `UUID` | Có | FK | `—` | Quản trị viên xác minh tài khoản ngân hàng. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `author_bank_accounts_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_users(id)`.
- `author_bank_accounts_pkey`: `PRIMARY KEY (id)`.
- `author_bank_accounts_status_check`: `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'VERIFIED'::character varying, 'REJECTED'::character varying])::text[])))`.
- `author_bank_accounts_verified_by_fkey`: `FOREIGN KEY (verified_by) REFERENCES app_users(id)`.
- `bank_environment_allowed`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `bank_owner_environment_identity`: `UNIQUE (author_id, environment, id)`.

**Index:**

- `author_bank_accounts_pkey`: `CREATE UNIQUE INDEX author_bank_accounts_pkey ON public.author_bank_accounts USING btree (id)`.
- `bank_owner_environment_identity`: `CREATE UNIQUE INDEX bank_owner_environment_identity ON public.author_bank_accounts USING btree (author_id, environment, id)`.
- `idx_banks_author_environment`: `CREATE INDEX idx_banks_author_environment ON public.author_bank_accounts USING btree (author_id, environment)`.

### `withdrawal_requests` → `WithdrawalRequest`

Yêu cầu rút thu nhập tối thiểu 50.000đ; giữ số tiền, trạng thái, người duyệt và version.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `author_id` | `UUID` | `UUID` | Không | FK | `—` | Tác giả nhận thu nhập/được theo dõi; FK app_users. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | FK | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `bank_account_id` | `UUID` | `UUID` | Không | FK | `—` | Tài khoản nhận rút; V17 ép cùng author_id và environment. |
| `amount_vnd` | `BIGINT` | `Long` | Không | — | `—` | Số tiền VNĐ nguyên của đơn nạp/yêu cầu rút/callback. |
| `idempotency_key` | `CHARACTER VARYING(100)` | `String` | Không | — | `—` | Khóa chống gửi lặp từ client; unique theo người dùng. |
| `status` | `CHARACTER VARYING(32)` | `String` | Không | — | `'REQUESTED'::character varying` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `reason` | `CHARACTER VARYING(1000)` | `String` | Không | — | `''::character varying` | Lý do từ chối/hủy/kết luận đối soát. |
| `approved_by` | `UUID` | `UUID` | Có | FK | `—` | Quản trị viên duyệt yêu cầu rút. |
| `version` | `BIGINT` | `Long` | Không | — | `0` | Số phiên bản optimistic locking hoặc phiên bản danh mục. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `paid_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Có | — | `—` | Thời điểm đã trả tiền được xác nhận. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `withdrawal_bank_same_owner_environment`: `FOREIGN KEY (author_id, environment, bank_account_id) REFERENCES author_bank_accounts(author_id, environment, id)`.
- `withdrawal_environment_allowed`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `withdrawal_requests_amount_vnd_check`: `CHECK (((amount_vnd >= 50000) AND (mod(amount_vnd, (1000)::bigint) = 0)))`.
- `withdrawal_requests_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES app_users(id)`.
- `withdrawal_requests_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES app_users(id)`.
- `withdrawal_requests_author_id_idempotency_key_key`: `UNIQUE (author_id, idempotency_key)`.
- `withdrawal_requests_bank_account_id_fkey`: `FOREIGN KEY (bank_account_id) REFERENCES author_bank_accounts(id)`.
- `withdrawal_requests_pkey`: `PRIMARY KEY (id)`.
- `withdrawal_requests_status_check`: `CHECK (((status)::text = ANY ((ARRAY['REQUESTED'::character varying, 'APPROVED'::character varying, 'PROCESSING'::character varying, 'RECONCILIATION_REQUIRED'::character varying, 'PAID'::character varying, 'REJECTED'::character varying, 'CANCELLED'::character varying])::text[])))`.

**Index:**

- `withdrawal_author_environment`: `CREATE INDEX withdrawal_author_environment ON public.withdrawal_requests USING btree (author_id, environment, created_at)`.
- `withdrawal_requests_author_id_idempotency_key_key`: `CREATE UNIQUE INDEX withdrawal_requests_author_id_idempotency_key_key ON public.withdrawal_requests USING btree (author_id, idempotency_key)`.
- `withdrawal_requests_pkey`: `CREATE UNIQUE INDEX withdrawal_requests_pkey ON public.withdrawal_requests USING btree (id)`.

### `withdrawal_allocations` → `WithdrawalAllocation`

Phân bổ yêu cầu rút vào các khoản thu nhập gốc; RESERVED/PAID/RELEASED phục vụ đối soát.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `withdrawal_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Yêu cầu rút cha; FK withdrawal_requests. |
| `earning_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Khoản thu nhập gốc được phân bổ cho yêu cầu rút. |
| `amount_vnd` | `BIGINT` | `Long` | Không | — | `—` | Số tiền VNĐ nguyên của đơn nạp/yêu cầu rút/callback. |
| `status` | `CHARACTER VARYING(12)` | `String` | Không | — | `—` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `withdrawal_allocations_amount_vnd_check`: `CHECK ((amount_vnd > 0))`.
- `withdrawal_allocations_earning_id_fkey`: `FOREIGN KEY (earning_id) REFERENCES author_earnings(id)`.
- `withdrawal_allocations_pkey`: `PRIMARY KEY (withdrawal_id, earning_id)`.
- `withdrawal_allocations_status_check`: `CHECK (((status)::text = ANY ((ARRAY['RESERVED'::character varying, 'PAID'::character varying, 'RELEASED'::character varying])::text[])))`.
- `withdrawal_allocations_withdrawal_id_fkey`: `FOREIGN KEY (withdrawal_id) REFERENCES withdrawal_requests(id)`.

**Index:**

- `idx_allocations_earning`: `CREATE INDEX idx_allocations_earning ON public.withdrawal_allocations USING btree (earning_id)`.
- `withdrawal_allocations_pkey`: `CREATE UNIQUE INDEX withdrawal_allocations_pkey ON public.withdrawal_allocations USING btree (withdrawal_id, earning_id)`.

### `private_assets` → `PrivateAsset`

Chứng từ riêng được mã hóa; không cung cấp URL công khai.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `owner_id` | `UUID` | `UUID` | Không | FK | `—` | Chủ sở hữu tài sản/tác phẩm; FK app_users. |
| `environment` | `CHARACTER VARYING(8)` | `String` | Không | — | `—` | DEMO hoặc LIVE; không gộp số dư và nguồn tiền giữa hai môi trường. |
| `ciphertext` | `TEXT` | `String` | Không | — | `—` | Nội dung chứng từ mã hóa; không công khai. |
| `mime_type` | `CHARACTER VARYING(40)` | `String` | Không | — | `—` | Kiểu MIME của chứng từ đã chuẩn hóa. |
| `checksum` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | SHA-256 nội dung để kiểm tra nhất quán; không thay thế quyền truy cập. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `private_assets_environment_allowed`: `CHECK (((environment)::text = ANY ((ARRAY['DEMO'::character varying, 'LIVE'::character varying])::text[])))`.
- `private_assets_owner_id_fkey`: `FOREIGN KEY (owner_id) REFERENCES app_users(id)`.
- `private_assets_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `private_assets_pkey`: `CREATE UNIQUE INDEX private_assets_pkey ON public.private_assets USING btree (id)`.

### `payout_attempts` → `PayoutAttempt`

Lần thực hiện chi thủ công, mã ngân hàng và chứng từ; v1 một lần thực hiện trên mỗi yêu cầu.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `withdrawal_id` | `UUID` | `UUID` | Không | FK, UNIQUE | `—` | Yêu cầu rút cha; FK withdrawal_requests. |
| `operator_id` | `UUID` | `UUID` | Không | FK | `—` | Quản trị viên thực hiện chi. |
| `status` | `CHARACTER VARYING(20)` | `String` | Không | — | `—` | Trạng thái nghiệp vụ; tập giá trị cụ thể xem CHECK và quy trình dịch vụ. |
| `bank_reference` | `CHARACTER VARYING(180)` | `String` | Có | UNIQUE | `—` | Mã tham chiếu ngân hàng duy nhất nếu có. |
| `evidence_asset_id` | `UUID` | `UUID` | Có | FK | `—` | Chứng từ riêng; FK private_assets. |
| `actual_amount_vnd` | `BIGINT` | `Long` | Có | — | `—` | Số VNĐ thực đã chi theo đối soát. |
| `confirmed_by` | `UUID` | `UUID` | Có | FK | `—` | Quản trị viên xác nhận kết quả chi. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |
| `confirmed_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Có | — | `—` | Thời điểm xác nhận kết quả chi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `payout_attempts_bank_reference_key`: `UNIQUE (bank_reference)`.
- `payout_attempts_confirmed_by_fkey`: `FOREIGN KEY (confirmed_by) REFERENCES app_users(id)`.
- `payout_attempts_evidence_asset_id_fkey`: `FOREIGN KEY (evidence_asset_id) REFERENCES private_assets(id)`.
- `payout_attempts_operator_id_fkey`: `FOREIGN KEY (operator_id) REFERENCES app_users(id)`.
- `payout_attempts_pkey`: `PRIMARY KEY (id)`.
- `payout_attempts_status_check`: `CHECK (((status)::text = ANY ((ARRAY['PROCESSING'::character varying, 'UNKNOWN'::character varying, 'SUCCEEDED'::character varying, 'FAILED'::character varying])::text[])))`.
- `payout_attempts_withdrawal_id_fkey`: `FOREIGN KEY (withdrawal_id) REFERENCES withdrawal_requests(id)`.
- `payout_attempts_withdrawal_id_key`: `UNIQUE (withdrawal_id)`.

**Index:**

- `payout_attempts_bank_reference_key`: `CREATE UNIQUE INDEX payout_attempts_bank_reference_key ON public.payout_attempts USING btree (bank_reference)`.
- `payout_attempts_pkey`: `CREATE UNIQUE INDEX payout_attempts_pkey ON public.payout_attempts USING btree (id)`.
- `payout_attempts_withdrawal_id_key`: `CREATE UNIQUE INDEX payout_attempts_withdrawal_id_key ON public.payout_attempts USING btree (withdrawal_id)`.

## Theo dõi, AI và nhật ký

### `reading_events` → `ReadingEvent`

Sự kiện đọc theo session, nếu người dùng cho phép; không chứa thân chương. session_id là mã đo lường, không là session đăng nhập.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `session_id` | `UUID` | `UUID` | Không | — | `—` | UUID phiên đo lường đọc; không phải cookie/session đăng nhập. |
| `user_id` | `UUID` | `UUID` | Có | FK | `—` | Người dùng liên quan; FK app_users. |
| `story_id` | `UUID` | `UUID` | Có | FK | `—` | Tác phẩm cha; FK stories. |
| `chapter_id` | `UUID` | `UUID` | Có | FK | `—` | Chương liên quan; FK chapters. |
| `event_type` | `CHARACTER VARYING(30)` | `String` | Không | — | `—` | Loại sự kiện đọc: bắt đầu, tick, hoàn thành... |
| `active_seconds` | `INTEGER` | `Integer` | Không | — | `0` | Số giây đọc chủ động trong sự kiện. |
| `progress_percent` | `INTEGER` | `Integer` | Không | — | `0` | Tiến độ phần trăm 0–100 theo kiểm tra service. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `reading_events_chapter_id_fkey`: `FOREIGN KEY (chapter_id) REFERENCES chapters(id)`.
- `reading_events_pkey`: `PRIMARY KEY (id)`.
- `reading_events_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.
- `reading_events_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `idx_reading_events_story_time`: `CREATE INDEX idx_reading_events_story_time ON public.reading_events USING btree (story_id, created_at)`.
- `idx_reading_events_user_time`: `CREATE INDEX idx_reading_events_user_time ON public.reading_events USING btree (user_id, created_at)`.
- `reading_events_pkey`: `CREATE UNIQUE INDEX reading_events_pkey ON public.reading_events USING btree (id)`.

### `ai_requests` → `AiRequest`

Nhật ký sử dụng AI/giới hạn tần suất; không lưu prompt hay câu trả lời.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `user_id` | `UUID` | `UUID` | Không | FK | `—` | Người dùng liên quan; FK app_users. |
| `feature` | `CHARACTER VARYING(30)` | `String` | Không | — | `—` | Loại chức năng AI được gọi. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `ai_requests_pkey`: `PRIMARY KEY (id)`.
- `ai_requests_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES app_users(id)`.

**Index:**

- `ai_requests_pkey`: `CREATE UNIQUE INDEX ai_requests_pkey ON public.ai_requests USING btree (id)`.
- `idx_ai_user_time`: `CREATE INDEX idx_ai_user_time ON public.ai_requests USING btree (user_id, created_at)`.

### `story_embeddings` → `StoryEmbedding`

Vector gợi ý một tác phẩm theo model và hash nội dung. V1 lưu JSON text; chưa dùng pgvector.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `story_id` | `UUID` | `UUID` | Không | PK, FK | `—` | Tác phẩm cha; FK stories. |
| `model` | `CHARACTER VARYING(120)` | `String` | Không | PK | `—` | Tên model dùng để sinh vector. |
| `content_hash` | `CHARACTER VARYING(64)` | `String` | Không | — | `—` | Hash nội dung dùng tạo embedding để phát hiện cache cũ. |
| `vector_json` | `TEXT` | `String` | Không | — | `—` | Mảng số thực dạng JSON text; app kiểm tra model/dimension, không phải pgvector v1. |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm cập nhật gần nhất. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `story_embeddings_pkey`: `PRIMARY KEY (story_id, model)`.
- `story_embeddings_story_id_fkey`: `FOREIGN KEY (story_id) REFERENCES stories(id)`.

**Index:**

- `story_embeddings_pkey`: `CREATE UNIQUE INDEX story_embeddings_pkey ON public.story_embeddings USING btree (story_id, model)`.

### `search_embeddings` → `SearchEmbedding`

Cache vector truy vấn theo query_hash và model, không lưu nguyên câu hỏi tìm kiếm.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `query_hash` | `CHARACTER VARYING(64)` | `String` | Không | PK | `—` | Hash truy vấn chuẩn hóa dùng làm cache key. |
| `model` | `CHARACTER VARYING(120)` | `String` | Không | PK | `—` | Tên model dùng để sinh vector. |
| `vector_json` | `TEXT` | `String` | Không | — | `—` | Mảng số thực dạng JSON text; app kiểm tra model/dimension, không phải pgvector v1. |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | `OffsetDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `search_embeddings_pkey`: `PRIMARY KEY (query_hash, model)`.

**Index:**

- `search_embeddings_pkey`: `CREATE UNIQUE INDEX search_embeddings_pkey ON public.search_embeddings USING btree (query_hash, model)`.

### `audit_events` → `AuditEvent`

Dấu vết thao tác quản trị/tài chính. target_id đa hình nên không là FK vào một bảng duy nhất.

| Trường | PostgreSQL | Class type | NULL | Khóa | Mặc định | Ý nghĩa |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `UUID` | `UUID` | Không | PK | `—` | Định danh UUID của bản ghi. |
| `actor_id` | `UUID` | `UUID` | Có | FK | `—` | Người thực hiện thao tác; có thể rỗng với tác vụ hệ thống. |
| `action` | `CHARACTER VARYING(60)` | `String` | Không | — | `—` | Mã thao tác audit. |
| `target_id` | `UUID` | `UUID` | Không | — | `—` | ID đối tượng audit đa hình; không FK tới một bảng đơn lẻ. |
| `detail` | `CHARACTER VARYING(2000)` | `String` | Có | — | `—` | Thông tin audit đã giới hạn, không chứa khóa/mật khẩu/số ngân hàng rõ. |
| `created_at` | `TIMESTAMP WITHOUT TIME ZONE` | `LocalDateTime` | Không | — | `CURRENT_TIMESTAMP` | Thời điểm tạo bản ghi. |

**Ràng buộc DB (nguyên văn PostgreSQL):**

- `audit_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES app_users(id)`.
- `audit_events_pkey`: `PRIMARY KEY (id)`.

**Index:**

- `audit_events_pkey`: `CREATE UNIQUE INDEX audit_events_pkey ON public.audit_events USING btree (id)`.
