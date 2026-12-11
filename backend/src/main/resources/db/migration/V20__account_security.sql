ALTER TABLE app_users ADD COLUMN security_version BIGINT NOT NULL DEFAULT 0;
CREATE TABLE security_rate_locks (id INTEGER PRIMARY KEY);
INSERT INTO security_rate_locks(id) VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15);
CREATE TABLE account_sessions (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), token_hash VARCHAR(64) NOT NULL UNIQUE,
 security_version BIGINT NOT NULL, role_snapshot VARCHAR(20) NOT NULL,
 user_agent VARCHAR(240) NOT NULL, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL, revoked_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX account_sessions_user ON account_sessions(user_id,expires_at);
CREATE TABLE password_resets (
 id UUID PRIMARY KEY, user_id UUID REFERENCES app_users(id), email VARCHAR(320) NOT NULL,
 otp_hash VARCHAR(64) NOT NULL, attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
 consumed BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX password_resets_user_time ON password_resets(user_id,created_at);
CREATE TABLE mail_outbox (
 id UUID PRIMARY KEY, recipient VARCHAR(320) NOT NULL, subject VARCHAR(200) NOT NULL,
 body_ciphertext TEXT NOT NULL, status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','PROCESSING','SENT','FAILED')),
 attempts INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 next_attempt_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 lease_until TIMESTAMP WITH TIME ZONE, sent_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX mail_outbox_due ON mail_outbox(status,next_attempt_at);
CREATE TABLE mfa_credentials (
 user_id UUID PRIMARY KEY REFERENCES app_users(id), secret_ciphertext TEXT,
 pending_ciphertext TEXT, pending_expires_at TIMESTAMP WITH TIME ZONE,
 enabled BOOLEAN NOT NULL DEFAULT FALSE, last_counter BIGINT NOT NULL DEFAULT -1,
 enabled_at TIMESTAMP WITH TIME ZONE
);
CREATE TABLE mfa_recovery_codes (
 user_id UUID NOT NULL REFERENCES app_users(id), code_hash VARCHAR(64) NOT NULL,
 used_at TIMESTAMP WITH TIME ZONE, PRIMARY KEY(user_id,code_hash)
);
CREATE TABLE transaction_authorizations (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), token_hash VARCHAR(64) NOT NULL UNIQUE,
 intent VARCHAR(40) NOT NULL, context_hash VARCHAR(64) NOT NULL, session_hash VARCHAR(64) NOT NULL,
 security_version BIGINT NOT NULL, expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
 consumed_at TIMESTAMP WITH TIME ZONE, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX transaction_authorizations_user ON transaction_authorizations(user_id,created_at);
