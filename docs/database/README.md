# Bộ chốt database Wain Story — v1 / V17

Mở [index.html](index.html) để đọc tài liệu có menu, tra cứu và sơ đồ. Không cần cài thêm phần mềm để xem HTML/SVG. Mở [diagrams.html](diagrams.html) để phóng to sơ đồ.

1. [Chốt quyết định, luồng và dữ liệu văn bản](DB_CONTRACT.md).
2. [Đủ 43 bảng / 299 trường](DATA_DICTIONARY.md).
3. [Class và ánh xạ source](CLASS_MODEL.md).
4. [66 khóa ngoại và bội số](RELATIONSHIPS.md).
5. [Cài PostgreSQL, tạo DB và nối source từng bước](POSTGRESQL_BEGINNER.md).
6. [SQL tổng tạo schema](../../database/01_schema.sql), [tạo role/database qua psql](../../database/00_create_database.psql), [kiểm tra](../../database/02_verify.sql).

Sau khi cài PostgreSQL 17 trên Windows, đứng tại thư mục project:

```powershell
.\scripts\init-postgres.ps1 -PgBin "C:\Program Files\PostgreSQL\17\bin"
```

Script hỏi mật khẩu trong terminal, chỉ chạy trên database mới/trống, không DROP hoặc ghi đè dữ liệu cũ. Chưa tạo dữ liệu truyện/người dùng/giao dịch mẫu. Toàn bộ 16 hình có nguồn Mermaid .mmd và SVG trong diagrams/. Source chuẩn là các Flyway migration, không chỉnh tay SQL tổng sau khi chốt.

Phiên bản này đã kiểm tra trên PostgreSQL 17.12 thật trong môi trường riêng và H2; xem [VALIDATION.json](VALIDATION.json). Website local chưa được chuyển database tự động.

Thương hiệu hiện tại: Wain Story — Chuyến hành trình qua những câu chuyện. V18 chỉ đổi nhãn hệ thống/thông tin demo, không đổi 43 bảng/299 trường của hợp đồng cấu trúc V17. SQL tổng gồm V1–V18. Các kiểm chứng cấu trúc V17 được giữ như lịch sử kiểm chứng.

V19 bổ sung finance_permissions (4 trường, 2 FK), tổng hiện hành 44 bảng/303 trường/68 FK. Xem [EVOLUTION_V19.md](EVOLUTION_V19.md); SQL tổng gồm V1–V19. Bộ registry/diagrams V17 là baseline lịch sử.

Hiện hành **V24**: [bổ sung V20–V24](EVOLUTION_V20_V24.md), [đủ 64 bảng / 485 trường / 116 FK](CURRENT_SCHEMA_V24.md). SQL tổng đã xuất lại tới V24; tài liệu và sơ đồ V17 bên trên là baseline lịch sử.
