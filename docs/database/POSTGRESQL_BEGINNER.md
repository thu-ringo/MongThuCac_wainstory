# Hướng dẫn PostgreSQL từ đầu — Wain Story

Hướng dẫn cho Windows, PostgreSQL 17 và pgAdmin 4. Có thể cài bản cập nhật mới nhất thuộc dòng 17.x. Không cần cài MySQL/MariaDB cho source này. Chưa chuyển dữ liệu H2 hiện tại; bạn đang tạo **một database mới, chưa có truyện hoặc tài khoản mẫu**.

## 1. Hiểu các khái niệm trước khi bấm

| Tên | Ý nghĩa trong project |
| --- | --- |
| PostgreSQL server | Dịch vụ lưu và truy vấn dữ liệu, thường chạy cổng 5432 |
| pgAdmin | Giao diện quản lý PostgreSQL, không phải một loại database khác |
| psql | Công cụ dòng lệnh đi kèm PostgreSQL để chạy SQL/file |
| postgres | Tài khoản quản trị cài đặt và database bảo trì mặc định; không dùng làm tài khoản ứng dụng |
| mongthucac | Tên database mới **và** role riêng của project trong hướng dẫn này |
| public | Schema chứa 43 bảng của project |
| Flyway | Quản lý thứ tự nâng cấp V1…V17 để các máy tạo cùng cấu trúc |

`chamtrang` xuất hiện trong compose/cấu hình cũ là tên kỹ thuật cũ; hướng dẫn mới dùng `mongthucac` và cấu hình DATABASE_URL rõ ràng. Không đổi tên hay xóa database cũ.

## 2. Cài PostgreSQL và pgAdmin

1. Mở [trang tải PostgreSQL cho Windows](https://www.postgresql.org/download/windows/), chọn installer EDB và PostgreSQL 17.x, Windows x64.
2. Khi chọn thành phần, giữ PostgreSQL Server, pgAdmin 4 và Command Line Tools. StackBuilder không bắt buộc cho project.
3. Ghi nhớ thư mục cài, thường là `C:\Program Files\PostgreSQL\17`. Thư mục dữ liệu nên có đủ dung lượng; không để trong thư mục source được Git quản lý.
4. Đặt mật khẩu riêng cho tài khoản `postgres`. Đây là mật khẩu quản trị máy PostgreSQL, **khác** mật khẩu quản trị viên trên website. Không gửi vào chat hoặc GitHub.
5. Chọn cổng 5432 nếu còn trống. Nếu installer báo đã có PostgreSQL trên cổng này, xác định dịch vụ hiện có trước; không gỡ/xóa dữ liệu. Có thể dùng cổng khác và sửa cùng cổng trong lệnh/config.
6. Hoàn tất cài đặt. Mở pgAdmin từ Start Menu. Master password của pgAdmin, nếu được hỏi, dùng để bảo vệ mật khẩu kết nối đã lưu, không thay mật khẩu role postgres.

Kiểm tra ở PowerShell:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" --version
Get-Service *postgres*
```

Nếu service chưa chạy, khởi động đúng dịch vụ PostgreSQL trong Windows Services. Không cần mở cổng ra Internet; project mới dùng 127.0.0.1.

## 3. Tạo database bằng một lệnh tổng — cách khuyến nghị

Mở PowerShell trong thư mục project:

```powershell
cd D:\KLTN\cham-trang
.\scripts\init-postgres.ps1 -PgBin "C:\Program Files\PostgreSQL\17\bin"
```

Script lần lượt:

1. Kết nối database `postgres` với role quản trị `postgres` và hỏi mật khẩu nếu cần.
2. Tạo role `mongthucac` không có quyền superuser/tạo role/tạo database.
3. Hỏi bạn đặt mật khẩu cho role `mongthucac` qua `\password`; nhập hai lần, ký tự không hiển thị.
4. Tạo database `mongthucac` thuộc role đó, UTF-8, múi giờ UTC, hạn chế quyền CREATE public schema.
5. Kết nối bằng role `mongthucac`, hỏi mật khẩu vừa đặt, chạy `database/01_schema.sql`.
6. Chạy `database/02_verify.sql`; kết quả số bảng nghiệp vụ là **43**, lịch sử Flyway có V1 đến V17 đều thành công.

Nếu PowerShell chặn chạy script, dùng cho lần chạy này:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\init-postgres.ps1 -PgBin "C:\Program Files\PostgreSQL\17\bin"
```

Nếu cổng là 5433:

```powershell
.\scripts\init-postgres.ps1 -PgBin "C:\Program Files\PostgreSQL\17\bin" -Port 5433
```

Script **không** có DROP DATABASE, DROP SCHEMA hay thay mật khẩu của role đang có. Nếu đã tồn tại role/database cùng tên, nó dừng để bạn kiểm tra, không tự ghi đè. Sau khi tạo được role/database nhưng bước schema lỗi, chỉ sửa nguyên nhân rồi chạy bước schema ở phần 4, không chạy lại toàn bộ từ đầu.

## 4. Hai câu lệnh nếu muốn tự chạy từng file

Chạy từ thư mục project. `00_create_database.psql` dành cho **psql**, không dán nguyên vào pgAdmin Query Tool vì nó chứa lệnh `\password`, `\connect`.

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -X -h 127.0.0.1 -p 5432 -U postgres -d postgres -v ON_ERROR_STOP=1 -f .\database\00_create_database.psql

& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -X -h 127.0.0.1 -p 5432 -U mongthucac -d mongthucac -v ON_ERROR_STOP=1 -f .\database\01_schema.sql
```

`01_schema.sql` là SQL PostgreSQL thuần, có transaction, đầy đủ CREATE/ALTER/INDEX và lịch sử Flyway. Nếu một bước schema lỗi thì transaction rollback, không giữ nửa cấu trúc. `CREATE DATABASE` phải chạy riêng ngoài transaction; đó là lý do tách file 00 và 01.

Chỉ chạy file 01 **một lần trên database trống**. Khi source có migration V18 trở lên, để Flyway nâng cấp; không replay file tổng trên dữ liệu đang có.

## 5. Kết nối và xem bảng trong pgAdmin

1. Trong pgAdmin chọn Register → Server nếu chưa có kết nối local.
2. General/Name: `PostgreSQL local`. Connection: Host `127.0.0.1`, Port `5432`, Maintenance database `postgres`, Username `postgres`, mật khẩu quản trị đã chọn.
3. Sau khi chạy script, Refresh mục Databases. Mở `mongthucac → Schemas → public → Tables`.
4. Bạn thấy 43 bảng nghiệp vụ và 1 bảng `flyway_schema_history`. Chưa có tác phẩm/người dùng/đơn nạp là đúng, không phải lỗi script.
5. Để chạy Query Tool bằng tài khoản ứng dụng, đăng ký một kết nối thứ hai: tên `Wain Story`, Host `127.0.0.1`, Port `5432`, Maintenance database `mongthucac`, Username `mongthucac`, mật khẩu role project. Dùng kết nối này để kiểm tra schema.

Mở Query Tool trên đúng database `mongthucac` rồi chạy:

```sql
SELECT current_database(), current_user;
SHOW server_encoding;
SHOW timezone;

SELECT count(*) AS business_tables
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND table_name <> 'flyway_schema_history';

SELECT version, description, success
FROM flyway_schema_history
ORDER BY installed_rank;
```

Để xem cấu trúc một bảng, chọn Properties → Columns/Constraints hoặc mở `DATA_DICTIONARY.md`. Không cần nhập dữ liệu mẫu để chứng minh bảng có tồn tại.

### Nếu chỉ dùng giao diện pgAdmin, không dùng script 00

Kết nối `postgres` → Login/Group Roles → Create → Login/Group Role, đặt tên `mongthucac`, mật khẩu ở Definition và cho Can login = Yes; không bật Superuser/Create roles/Create databases. Sau đó Databases → Create → Database: tên `mongthucac`, Owner `mongthucac`, Encoding UTF8.

Kết nối vào database mới, chạy `ALTER DATABASE mongthucac SET timezone TO 'UTC';` với quyền owner/admin. Sau đó mở kết nối thứ hai bằng **role mongthucac** như trên, mở Query Tool, File → Open file `database/01_schema.sql`, Execute. Điều này tránh vô tình tạo bảng do superuser postgres sở hữu.

## 6. Nối website vào database mới khi bạn sẵn sàng

Hiện website đang dùng H2 local. Chưa cần chuyển ngay để đọc/duyệt tài liệu DB. Khi muốn chuyển:

1. Dừng backend/frontend bằng `stop.cmd`; giữ nguyên dữ liệu H2 và file cấu hình hiện có để có đường quay lại.
2. Trong `.env.local`, **chỉ thêm/cập nhật** các dòng dưới; không ghi đè các dòng SMTP/AI/OTP/AES đã có.

```dotenv
DATABASE_URL=jdbc:postgresql://127.0.0.1:5432/mongthucac
DATABASE_USER=mongthucac
DATABASE_PASSWORD=mat-khau-role-mongthucac-ban-vua-dat
APP_DEMO=false
PAYOUT_MODE=DISABLED
```

3. Ở PowerShell chạy source, bật profile PostgreSQL và JVM UTC:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'postgres'
$env:JAVA_TOOL_OPTIONS = '-Duser.timezone=UTC'
.\start.cmd
```

`SPRING_PROFILES_ACTIVE` cần đặt trong terminal như trên; launcher hiện đọc các biến DATABASE/APP từ `.env.local` nhưng không tự đọc mọi tên SPRING_ vào process. Nếu quên bật profile, backend vẫn dùng H2. Không cần sửa application.yml bằng mật khẩu rõ.

4. Backend mới build sẽ thấy 17 migration đã có trong lịch sử và validate, không tạo lại bảng. Không cần bật baseline-on-migrate hoặc tắt Flyway.
5. `APP_DEMO=false` ngăn seed truyện/tài khoản/giao dịch mẫu. Database trống chưa có tài khoản quản trị; việc tạo admin/dữ liệu ban đầu sẽ làm ở bước chốt dữ liệu sau, không lấy admin PostgreSQL để đăng nhập website.

Role `mongthucac` là owner không-superuser để học/chạy local. Khi triển khai thật, nên tách role migration có DDL và role runtime chỉ có quyền DML cần thiết. Việc đó cần cấu hình Flyway riêng, không tự dùng superuser cho API.

## 7. Kiểm tra dữ liệu văn bản dài

Trong Query Tool, chạy câu SELECT không chèn dữ liệu:

```sql
SELECT length(repeat('Trăng sáng trên Wain Story. ', 10000)) AS characters,
       octet_length(repeat('Trăng sáng trên Wain Story. ', 10000)) AS utf8_bytes;

SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;
SELECT pg_size_pretty(pg_total_relation_size('chapter_revisions')) AS revisions_with_toast_indexes;
```

Kết quả ký tự và byte khác nhau vì tiếng Việt mã hóa UTF-8. `TEXT` lưu văn bản dài; TOAST tự xử lý nén/lưu ngoài trang. API vẫn áp dụng giới hạn chương để người dùng dễ đọc và chống request quá lớn, không phải vì database chỉ chứa được một truyện ngắn.

## 8. Sao lưu trước khi có dữ liệu thật

Trong PowerShell, chọn đường dẫn backup ngoài Git:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -h 127.0.0.1 -p 5432 -U mongthucac -d mongthucac -Fc -f "D:\MTC-backups\mongthucac.backup"
```

Tạo thư mục backup trước nếu chưa có. File `-Fc` dùng với pg_restore; không dán vào Query Tool. Khi thử khôi phục, tạo **một database mới** rồi restore vào đó; không thử ghi đè database đang dùng. Backup DB chưa bao gồm thư mục ảnh bìa/avatar và khóa mã hóa ngoài DB; cần sao lưu các phần đó riêng và kiểm tra phục hồi thực tế.

Không commit backup chứa thông tin cá nhân/tài khoản vào GitHub. `.env.local` không phải file để chia sẻ.

## 9. Lỗi thường gặp

| Lỗi | Cách kiểm tra |
| --- | --- |
| psql not recognized | Dùng đường dẫn đầy đủ tới psql.exe như hướng dẫn, không cần sửa PATH ngay |
| connection refused | Kiểm tra dịch vụ PostgreSQL đang chạy, đúng host/cổng |
| password authentication failed | Kiểm tra đúng role postgres hoặc mongthucac; mật khẩu DB khác mật khẩu website |
| role/database already exists | Dừng script tổng; xem đối tượng đã có. Nếu database trống, chỉ chạy 01; không tự DROP dữ liệu |
| public schema is not empty | Không chạy lại SQL tổng. Dùng Flyway cho database có dữ liệu/lịch sử |
| relation already exists/Flyway checksum mismatch | Kiểm tra đã dùng đúng database và đúng bộ migration. Không tắt validate hoặc sửa checksum để lờ lỗi |
| app vẫn hiện dữ liệu demo | Kiểm tra SPRING_PROFILES_ACTIVE, URL, APP_DEMO và dừng đúng instance backend cũ |
| chữ tiếng Việt lỗi | Kiểm tra server_encoding=UTF8 và file SQL UTF-8; không đổi sang ANSI |
| permission denied | Dùng role owner tạo schema; đừng tạo nửa bảng bằng postgres rồi chạy nửa còn lại bằng role khác |

Nguồn chính thức: [Windows installer](https://www.postgresql.org/download/windows/), [CREATE DATABASE](https://www.postgresql.org/docs/17/manage-ag-createdb.html), [psql](https://www.postgresql.org/docs/17/app-psql.html), [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html).
