# Bổ sung V19: phân quyền tài chính

V17 là baseline đã kiểm chứng PostgreSQL: 43 bảng, 299 trường, 66 FK. V18 chỉ đổi thương hiệu. V19 thêm **một bảng, bốn trường, hai FK**: cấu trúc hiện tại là **44 bảng nghiệp vụ, 303 trường, 68 FK**, không tính `flyway_schema_history`. Các thống kê/ảnh/registry V17 được giữ làm baseline; đọc bổ sung này khi dùng V19. Nguồn chạy chuẩn là migrations và `database/01_schema.sql` đã xuất lại đến V19.

| Trường `finance_permissions` | Kiểu | Ràng buộc / ý nghĩa |
| --- | --- | --- |
| user_id | UUID | NOT NULL; FK app_users.id; phần đầu PK ghép |
| permission | VARCHAR(32) | NOT NULL; phần sau PK ghép; CHECK VIEW, VERIFY_BANK, APPROVE, EXECUTE, RECONCILE |
| granted_by | UUID | NOT NULL; FK app_users.id; người phụ trách cấp quyền |
| created_at | TIMESTAMPTZ | NOT NULL; DEFAULT CURRENT_TIMESTAMP |

Một tài khoản ADMIN có 0..5 quyền; một tài khoản có thể cấp nhiều quyền cho các tài khoản khác. Unique PK(user_id, permission) ngăn cấp trùng. Quyền chỉ có hiệu lực khi người nhận vẫn là ADMIN, kiểm tra lại trong FinanceAccess ở mỗi request. Không suy ra quyền từ role do client gửi hoặc nút bị ẩn.

```mermaid
erDiagram
  app_users ||--o{ finance_permissions : receives
  app_users ||--o{ finance_permissions : grants
  finance_permissions {
    uuid user_id PK,FK
    varchar permission PK
    uuid granted_by FK
    timestamptz created_at
  }
```

Class nghiệp vụ bổ sung: `FinancePermission(userId: UUID, permission: FinancePermissionCode, grantedBy: UUID, createdAt: Instant)`. FinanceAccess là service áp dụng luật cấp quyền và kiểm tra, không phải bảng database. Người phụ trách đầu tiên được xác định bằng FINANCE_OWNER_EMAIL tại môi trường triển khai, không qua API tự cấp quyền. Mọi thay đổi quyền ghi audit_events. Thu hồi là xóa grant hiện hành, không xóa audit cũ.

Các nghiệp vụ tiền, tỷ giá 1 xu = 1.000đ, chia 70/30, số dư và lịch sử V16/V17 giữ nguyên. Không backfill quyền tài chính cho mọi ADMIN cũ. V19 đã có test H2; chưa coi kiểm chứng PostgreSQL V17 là kết quả PostgreSQL V19.
