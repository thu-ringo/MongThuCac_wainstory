CREATE TABLE finance_permissions (
 user_id UUID NOT NULL REFERENCES app_users(id),
 permission VARCHAR(32) NOT NULL CHECK(permission IN ('VIEW','VERIFY_BANK','APPROVE','EXECUTE','RECONCILE')),
 granted_by UUID NOT NULL REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,permission)
);
