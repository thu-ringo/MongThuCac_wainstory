# Wain Story

**Chuyến hành trình qua những câu chuyện.**

Website đọc và sáng tác truyện với giao diện tím – vàng – giấy kem, bìa sách 3D, phòng sáng tác tự lưu, kiểm duyệt theo đoạn và ví xu mở khóa chương. Dự án khóa luận ngành Kỹ thuật phần mềm. Tên package nội bộ `cham-trang` được giữ để tương thích source; thương hiệu hiển thị là **Wain Story**.

## Giao diện thực tế

Ảnh chụp website chạy với dữ liệu demo, không phải bản thiết kế tham khảo.

| Trang chủ: banner, tìm kiếm và bộ lọc | Phòng sáng tác ba cột |
| --- | --- |
| ![Trang chủ](docs/screenshots/home.png) | ![Phòng sáng tác](docs/screenshots/studio.png) |

| Đọc truyện | Ví xu |
| --- | --- |
| ![Đọc truyện](docs/screenshots/reader.png) | ![Ví xu](docs/screenshots/wallet.png) |

| Đăng nhập | Tổng quan quản trị |
| --- | --- |
| ![Đăng nhập](docs/screenshots/login.png) | ![Quản trị](docs/screenshots/admin.png) |

## Chức năng hiện có

| Nhóm | Chức năng |
| --- | --- |
| Trang chủ | Hợp nhất Khám phá; banner/kệ 3D chuyển sau 3 giây; tìm tên/tác giả/từ khóa; lọc thể loại, miễn phí/trả xu, độ dài/sắp xếp; phân trang; xếp hạng tuần/tháng/tất cả. |
| Đọc truyện | Xoay bìa CSS 3D hai trục, mở giới thiệu, fullscreen; đọc chương 2D, đổi font/cỡ chữ/nền/chiều rộng; mục lục, tiến độ, highlight/ghi chú riêng; bình luận có tổng số và ô nhập dài. |
| Quyền đọc | Khách đọc ba chương đầu; chương sau yêu cầu đăng nhập; mở chương trả xu một lần và đọc lại. Backend kiểm tra quyền trước khi trả nội dung. |
| Tài khoản | OTP email, session, BCrypt; hồ sơ/avatar/crop; ID công khai đổi tối đa một lần/7 ngày; sở thích, thư viện, yêu thích, thông báo/hỗ trợ. |
| Tác giả | Tạo truyện/chương; Tiptap; tự lưu khoảng 1,8 giây sau thay đổi, dự phòng IndexedDB; lưu thủ công/xem trước/fullscreen; quản lý thông tin/nhân vật/bìa/cài đặt; crop bìa 9:16; gửi duyệt. |
| Biên tập | ADMIN chọn đoạn/highlight/nhận xét; tác giả trả lời/đánh dấu xử lý, sửa/gửi lại; snapshot và lịch sử lượt duyệt; duyệt để công bố; giữ bản công khai cũ trong lúc sửa. |
| Quản trị | Tổng quan, truyện/bản thảo, thể loại/thẻ, người dùng/vai trò, giao dịch/doanh thu/báo cáo/cài đặt. ADMIN không có phòng sáng tác. |
| Ví xu | Sáu gói nạp, 10.000 VND = 10 xu, mở chương 1–2 xu; sổ cái/chống cộng-trừ lặp/lịch sử; adapter SePay và webhook đã có. Mặc định MOCK. |
| AI | Chat riêng, tìm embeddings và trợ lý OpenAI; cần key/model và consent. Từ khóa vẫn hoạt động khi AI tắt. |
| Nhạc/tracking | Ba không gian ambient Web Audio, chọn/bật/tắt/âm lượng; tracking có đồng ý, thời gian đọc/cá nhân hóa. |

Trạng thái và giới hạn: [FEATURES.md](docs/FEATURES.md). Đã có thu nhập 70/30 và luồng rút tối thiểu 50 xu, duyệt/đối soát thủ công ở DEMO; xem [WITHDRAWALS.md](docs/WITHDRAWALS.md). OAuth Google/Facebook/Apple, lịch tự đăng chương, chi ngân hàng thật và hoàn tiền chưa hoàn thiện. Các nút/mẫu giao diện không đồng nghĩa tích hợp dịch vụ ngoài đã hoạt động.

## Mốc giao diện nhánh front-end — 10/12/2026

- Giao diện tím/vàng đồng bộ; đăng nhập/đăng ký vừa viewport, hộp sửa hồ sơ cuộn bên trong viền.
- Tiêu đề Viết truyện/Bảng xếp hạng đồng nhất font và khoảng cách; bình luận tự giãn theo nội dung.
- Hộp nhạc và chat chung kích thước/vị trí trên nút nhạc. Trang đọc đã bỏ hai công cụ AI và ghi chú cá nhân; hộp AI chung vẫn có ở các trang khác.
- Mã API ghi chú và dữ liệu cũ vẫn được giữ; highlight/feedback của quản trị khi duyệt bản thảo là chức năng riêng.
- Luồng rút tiền và giới hạn dịch vụ thật được ghi rõ trong tài liệu bên dưới.

## Database đã chốt — cấu trúc v1 / V17

[Mở tài liệu HTML](docs/database/index.html) · [ERD và class có phóng to](docs/database/diagrams.html) · [43 bảng/299 trường](docs/database/DATA_DICTIONARY.md) · [Hướng dẫn PostgreSQL từ đầu](docs/database/POSTGRESQL_BEGINNER.md).

Database PostgreSQL mới có 43 bảng nghiệp vụ, 299 trường, 66 FK. [SQL tổng](database/01_schema.sql) chạy trên database trống; [init-postgres.ps1](scripts/init-postgres.ps1) tạo role/database và hỏi mật khẩu qua psql. Không tự chuyển dữ liệu H2, không tạo tài khoản/truyện mẫu. Các lần nâng cấp tiếp theo dùng Flyway; [export-db-bootstrap.py](scripts/export-db-bootstrap.py) kiểm tra/tái tạo snapshot từ migration.

## Công nghệ và cấu trúc

- Frontend: Next.js 16, React 19, TypeScript, CSS, Lucide, Tiptap, react-easy-crop; font phục vụ từ dự án.
- Backend: Java 21+, Spring Boot 3.5, Spring Security, JDBC, Flyway.
- Kiến trúc modular monolith: identity/catalog/publishing/reading/wallet; giao dịch ví tại database.
- H2 lưu file để chạy nhanh; PostgreSQL 17 cho tích hợp/đánh giá.
- Sách hiện dùng mặt ghép/transform CSS 3D. Source có Three.js/React Three Fiber, không có nghĩa mọi trang dùng WebGL.

```text
KLTN_MongThuCac/
  backend/           API, nghiệp vụ, migrations, JUnit
  frontend/               Next.js, React, tài sản giao diện
  data/              Truyện mẫu và nguồn văn bản/bìa
  docs/              Kiến trúc, API, tích hợp, ảnh giao diện
  scripts/           Launcher, cấu hình local, SMTP thử nghiệm
  .mvn/settings.xml  Maven Central
  .env.example       Mẫu PostgreSQL/thanh toán
  .env.local.example Mẫu AI/email
  compose.yml        PostgreSQL phát triển
  start.cmd / stop.cmd
```

## 1. Chuẩn bị môi trường

| Công cụ | Yêu cầu |
| --- | --- |
| Git | Clone source |
| Node.js | 22+, kèm npm |
| JDK | 21+, cần javac, không chỉ JRE |
| Maven | 3.9+; launcher Windows cũng tìm Maven của IntelliJ |
| Docker Desktop | Chỉ cần cho PostgreSQL/Testcontainers |

Kiểm tra PowerShell:

```powershell
git --version
node --version
npm.cmd --version
java -version
javac -version
mvn.cmd -version
```

Nếu Maven nhận sai Java, đặt đường dẫn JDK thực tế:

```powershell
$env:JAVA_HOME='C:\Program Files\Java\jdk-21'
$env:Path="$env:JAVA_HOME\bin;$env:Path"
```

Không cần MariaDB cho bản source này.

## 2. Chạy nhanh trên Windows — khuyến nghị

```powershell
git clone --branch front-end https://github.com/thu-ringo/KLTN_MongThuCac.git
cd KLTN_MongThuCac
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-config.ps1
.\start.cmd
```

Repository private cần tài khoản GitHub có quyền. Script setup tạo `.env.local` với `OTP_SECRET` ngẫu nhiên, AI tắt, SMTP local; giữ nguyên nếu file đã tồn tại. Không commit file này.

Có thể nhấp đúp `start.cmd`. Launcher cài dependencies frontend khi thiếu, đóng gói backend khi source mới hơn JAR, build production rồi mở trình duyệt. Lần đầu cần Internet; chờ thông báo `Ready`.

| Địa chỉ | Chức năng |
| --- | --- |
| http://localhost:3000 | Website; dùng để đăng nhập/thử chức năng |
| http://127.0.0.1:8090/actuator/health | Kiểm tra API: UP |
| http://127.0.0.1:8025 | Hộp thư OTP khi dùng SMTP local |

**SMTP local không gửi đến Gmail.** Đăng ký rồi mở 8025 lấy OTP; thư chỉ nằm trong RAM. API `/api/*` và ảnh upload `/media/*` đi qua Next.js đến backend.

Dừng hoặc nạp lại cấu hình:

```powershell
.\stop.cmd
.\start.cmd
```

Launcher không tự chiếm cổng của ứng dụng khác. H2/ảnh upload lưu trong `backend/runtime/`, giữ sau khi dừng, không commit. Log nằm ở `.cache/`.

## 3. Tài khoản demo trên database mới

| Vai trò | Email | Mật khẩu mặc định |
| --- | --- | --- |
| Độc giả & tác giả | reader@chamtrang.local | ChamTrang!2026 |
| Tác giả có truyện mẫu | author@chamtrang.local | ChamTrang!2026 |
| Quản trị viên | admin@chamtrang.local | ChamTrang!2026 |

Seeder chạy khi `APP_DEMO=true` và database chưa có người dùng. Tài khoản riêng trên máy phát triển không nằm trong Git. `DEMO_PASSWORD` chỉ áp dụng lúc seed, không đổi mật khẩu đã có. Triển khai công khai cần tắt demo/thiết lập ADMIN riêng.

Kịch bản thử:

1. Khách: Trang chủ → tìm truyện → xoay/mở bìa → đọc ba chương đầu.
2. Reader: lưu truyện, tùy chọn đọc, ghi chú/bình luận → nạp MOCK → mở chương trả xu của truyện demo.
3. Author: Viết truyện → chọn tác phẩm/chương → sửa/chờ tự lưu → xem trước → gửi duyệt.
4. Admin: Kiểm duyệt → chọn đoạn/highlight/nhận xét → yêu cầu sửa hoặc duyệt.
5. Author xem phản hồi/sửa/gửi lại; admin duyệt để công bố.

## 4. Development bằng terminal

Chạy các terminal riêng. Cách thủ công không tự đọc `.env.local`; đặt biến môi trường trong shell/IDE hoặc dùng launcher để nạp file.

**Terminal 1, từ gốc — SMTP local:**

```powershell
node scripts/dev-mailbox.mjs
```

**Terminal 2, từ gốc — API:**

```powershell
cd backend
mvn.cmd -s ../.mvn/settings.xml "-Dmaven.repo.local=../.cache/m2" spring-boot:run
```

Mặc định H2 file, SMTP 127.0.0.1:1025, AI tắt, ví MOCK.

**Terminal 3, từ gốc — frontend:**

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Bash/macOS/Linux: thay `mvn.cmd` bằng `mvn`, `npm.cmd` bằng `npm`; launcher `.cmd/.ps1` dành cho Windows. Tự đặt biến môi trường tùy chọn trong shell.

Frontend gọi `http://127.0.0.1:8090`. Nếu đổi cổng API, đặt `API_INTERNAL_URL` cho Next.js trước khi chạy/build. Rewrite cấu hình lúc build.

**Production thủ công:** dừng tiến trình cũ trước khi build.

```powershell
# Từ backend/
mvn.cmd -s ../.mvn/settings.xml "-Dmaven.repo.local=../.cache/m2" package
java -jar target/cham-trang-api-0.1.0.jar --server.port=8090

# Terminal riêng từ frontend/
npm.cmd ci
npm.cmd run build
npm.cmd start -- --port 3000
```

## 5. PostgreSQL

Từ gốc:

```powershell
Copy-Item .env.example .env
# Sửa DATABASE_PASSWORD trong .env thành mật khẩu riêng.
docker compose up -d postgres
docker compose ps
```

Dừng ứng dụng đang chạy, đặt biến rồi khởi động:

```powershell
$env:SPRING_PROFILES_ACTIVE='postgres'
$env:DATABASE_URL='jdbc:postgresql://127.0.0.1:5432/chamtrang'
$env:DATABASE_USER='chamtrang'
$env:DATABASE_PASSWORD='MAT_KHAU_TRUNG_VOI_FILE_ENV'
$env:APP_DEMO='true' # Chỉ demo/phát triển.
.\start.cmd
```

Compose đọc `.env`; Spring Boot không tự đọc file này. `SPRING_PROFILES_ACTIVE` phải đặt trong shell/IDE, kể cả khi dùng launcher. Flyway tạo schema, không import SQL thủ công. H2/PostgreSQL là dữ liệu riêng, không tự chuyển đổi. Không chạy `docker compose down -v` nếu còn cần dữ liệu.

## 6. Gmail, OpenAI và SePay

### Gmail gửi OTP thật

Sửa `.env.local` trên máy, không ghi bí mật vào file mẫu:

```dotenv
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_AUTH=true
MAIL_TLS=true
MAIL_USERNAME=YOUR_GMAIL_ADDRESS
MAIL_PASSWORD=YOUR_GMAIL_APP_PASSWORD
MAIL_FROM=YOUR_GMAIL_ADDRESS
```

Giữ `OTP_SECRET` ngẫu nhiên. Dùng Gmail App Password sau khi bật xác minh hai bước, không dùng mật khẩu thường. Chạy stop/start. Kiểm tra Spam/log lỗi SMTP; không chia sẻ OTP/secret.

### OpenAI — tùy chọn, có chi phí API

```dotenv
AI_ENABLED=true
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=YOUR_PRIVATE_API_KEY
AI_MODEL=YOUR_AVAILABLE_MODEL
AI_EMBEDDING_MODEL=text-embedding-3-small
```

Model phải hỗ trợ Responses và project API có quyền dùng. Giữ `AI_ENABLED=false` để chỉ thử nghiệp vụ/giao diện. Không có key thật trong repo; launcher không tự kiểm tra OpenAI trả phí. Xem [INTEGRATIONS.md](docs/INTEGRATIONS.md).

### Ví xu và SePay

- `PAYMENT_MODE=MOCK` mặc định: nạp thử, không thu tiền.
- `DISABLED`: không nhận nạp xu.
- `SEPAY`: có adapter/đơn/QR/webhook, cần SePay/ngân hàng và HTTPS public; chưa kiểm chứng giao dịch thật trong bản bàn giao.

```dotenv
PAYMENT_MODE=SEPAY
PAYMENT_BANK_ACCOUNT=YOUR_BANK_ACCOUNT
PAYMENT_BANK_CODE=YOUR_BANK_CODE
PAYMENT_ACCOUNT_NAME=YOUR_ACCOUNT_NAME
PAYMENT_SEPAY_WEBHOOK_KEY=YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
PAYMENT_ORDER_TTL_MINUTES=30
```

Webhook JSON: `POST /api/v1/payments/sepay/webhook`, xác thực API Key theo adapter. Trình duyệt/nút đã chuyển khoản chỉ kiểm tra trạng thái; webhook hợp lệ mới cộng xu. Kiểm tra tài khoản/mã/số tiền/thời hạn, chống lặp; ngoại lệ chuyển `REVIEW_REQUIRED`. Cần đối soát/hoàn tiền/đánh giá vận hành trước khi thu thật. Không chuyển khoản theo QR minh họa.

## 7. Kiểm thử

```powershell
# Từ backend/: H2 và provider giả lập.
mvn.cmd -s ../.mvn/settings.xml "-Dmaven.repo.local=../.cache/m2" test

# Hoặc kiểm tra cốt lõi, gồm tổng bình luận > 50.
mvn.cmd -s ../.mvn/settings.xml "-Dmaven.repo.local=../.cache/m2" "-Dtest=CoreIntegrationTest" test

# Từ frontend/
npm.cmd run typecheck
npm.cmd run build
```

Test PostgreSQL dùng Testcontainers, cần Docker để thực sự chạy; có thể skip nếu không có Docker. Không tính skip là đã đạt PostgreSQL. Báo cáo: `backend/target/surefire-reports/`.

Kiểm chứng gần nhất: frontend build đạt; 11 CoreIntegrationTest đạt; Edge desktop/mobile cho Trang chủ, tài khoản, bình luận, tự lưu, xem trước/fullscreen. Không gọi OpenAI trả phí hoặc chuyển tiền thật. [VALIDATION.md](docs/VALIDATION.md) ghi các kết quả lịch sử theo mốc.

## 8. Xử lý lỗi

| Hiện tượng | Cách xử lý |
| --- | --- |
| Cổng 3000/8090 bị chiếm | stop.cmd của dự án; xác định ứng dụng giữ cổng, không tắt tiến trình ngẫu nhiên. |
| Maven/JDK không thấy | Kiểm tra PATH, JAVA_HOME, javac; mở terminal mới sau cài/sửa PATH. |
| Không ghi đè JAR/.next | Dừng backend/frontend trước build rồi chạy lại. |
| OTP không có trong Gmail | Mặc định SMTP local: mở 8025; gửi thật cần App Password/restart. |
| AI chưa sẵn sàng | Kiểm tra biến/model/quyền API; AI tắt vẫn đọc/tìm từ khóa/viết được. |
| Không tải API | Xem .cache/api-stderr.log và web-stderr.log; kiểm tra API_INTERNAL_URL/backend health. Dùng cùng localhost khi đăng nhập. |
| Không có ADMIN trên máy mới | H2 mới seed mặc định; PostgreSQL cần APP_DEMO=true khi database chưa có người dùng. |
| Không nghe nhạc | Bấm bật/chọn nhạc trực tiếp; kiểm tra âm lượng frontend/tab/thiết bị. Không phát trước thao tác người dùng. |
| Muốn sao lưu | Sao lưu database và backend/runtime/covers; không commit runtime. |

## Dữ liệu và tài liệu

Năm truyện: **Hai đứa trẻ, Gió lạnh đầu mùa, Dưới bóng hoàng lan, Nhà mẹ Lê, Sống chết mặc bay**. Phần đọc chia để demo, không phải chương nguyên tác. **Thành phố sau trang giấy** và tác giả Minh An là dữ liệu minh họa cho luồng trả xu.

Nguồn văn bản/ghi công: [sources.json](data/sources.json), [SOURCES.txt](data/SOURCES.txt). Bìa: [cover-sources.json](data/cover-sources.json). Không mặc nhiên có quyền thương mại đối với ảnh bìa/tài sản minh họa; cần rà soát trước khi phát hành. Không crawl truyện thương mại vào repo.

- [Thu nhập tác giả và rút tiền](docs/WITHDRAWALS.md)
- [Sơ đồ use case và actor](docs/BA/use-cases/Use_Case_Mong_Thu_Cac.html)
- [Trạng thái tính năng](docs/FEATURES.md)
- [Kiến trúc](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Tích hợp](docs/INTEGRATIONS.md)
- [Kiểm chứng](docs/VALIDATION.md)
- [Lộ trình](docs/ROADMAP.md)

Chỉ source, dữ liệu mẫu, tài sản giao diện và cấu hình mẫu được commit. API key, Gmail App Password, OTP, database cá nhân, log, build và dependencies không thuộc repository.

## Bổ sung vận hành Wain Story

Source giao diện: `frontend/`; API Java: `backend/`, hai thư mục cùng cấp. Tên cũ `web/` đã được đổi, launcher vẫn là `start.cmd`. Tham khảo [triển khai và kiểm thử tải](docs/PRODUCTION.md), [cập nhật phân quyền database V19](docs/database/EVOLUTION_V19.md). `scripts/start.ps1 -Production` chỉ chọn bản build frontend cho local; không tự bật profile production của backend.


Bổ sung 11/12/2026: [bảo mật và nghiệp vụ V20–V24](docs/SECURITY_AND_COMMUNITY.md), [trạng thái nghiệm thu](docs/RELEASE-READINESS.md). Đã có quên/đổi mật khẩu, quản lý phiên, MFA tài chính, hoàn/đối soát, phản hồi ticket, báo cáo nội dung, lịch công bố/tập và thu nhập tác giả. Các backlog cũ là lịch sử; dùng báo cáo nghiệm thu để xác định phần còn cần cấu hình thật.
