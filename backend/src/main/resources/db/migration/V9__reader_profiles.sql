ALTER TABLE app_users ADD COLUMN user_handle VARCHAR(24);
ALTER TABLE app_users ADD COLUMN handle_changed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE app_users ADD COLUMN avatar_url VARCHAR(500);
ALTER TABLE app_users ADD COLUMN location VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE app_users ADD COLUMN profile_version INTEGER NOT NULL DEFAULT 0;
UPDATE app_users SET user_handle='u_' || SUBSTRING(REPLACE(CAST(id AS VARCHAR),'-',''),1,20);
CREATE UNIQUE INDEX idx_user_handle_unique ON app_users(user_handle);
CREATE TABLE user_interests (
 user_id UUID NOT NULL REFERENCES app_users(id),
 genre VARCHAR(50) NOT NULL,
 PRIMARY KEY(user_id,genre)
);
CREATE TABLE avatar_assets (
 id UUID PRIMARY KEY,
 owner_id UUID NOT NULL REFERENCES app_users(id),
 file_name VARCHAR(100) NOT NULL,
 width INTEGER NOT NULL,
 height INTEGER NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
