-- WAIN STORY: empty-database bootstrap, structural contract v1 (V1..V24).
-- Generated from backend/src/main/resources/db/migration. Never run on an existing schema.
-- No application users, stories, chapters, orders, bank accounts or payments are seeded.
-- Only technical lock slots and Flyway bookkeeping rows are initialized.
-- PostgreSQL 17; UTF8; run as the database owner, not the postgres superuser.
BEGIN;
SET LOCAL TIME ZONE 'UTC';
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public') THEN
   RAISE EXCEPTION 'public schema is not empty. Use Flyway migrations for an existing database; do not replay this bootstrap.';
 END IF;
END $guard$;

-- ===== V1__initial_schema.sql =====
CREATE TABLE app_users (
 id UUID PRIMARY KEY, email VARCHAR(320) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
 display_name VARCHAR(120) NOT NULL, role VARCHAR(20) NOT NULL DEFAULT 'USER', author_bio TEXT,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE cover_assets (
 id UUID PRIMARY KEY, owner_id UUID NOT NULL REFERENCES app_users(id), file_name VARCHAR(100) NOT NULL UNIQUE,
 width INTEGER NOT NULL, height INTEGER NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE stories (
 id UUID PRIMARY KEY, slug VARCHAR(220) NOT NULL UNIQUE, owner_id UUID NOT NULL REFERENCES app_users(id),
 title VARCHAR(200) NOT NULL, author_name VARCHAR(120) NOT NULL, synopsis VARCHAR(2000) NOT NULL,
 genre VARCHAR(80) NOT NULL, cover_url VARCHAR(300) NOT NULL, status VARCHAR(20) NOT NULL,
 monetized BOOLEAN NOT NULL DEFAULT FALSE, source_url VARCHAR(800), attribution TEXT,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX stories_status_updated ON stories(status, updated_at);
CREATE TABLE chapters (
 id UUID PRIMARY KEY, story_id UUID NOT NULL REFERENCES stories(id), sequence INTEGER NOT NULL,
 title VARCHAR(200) NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'DRAFT', review_status VARCHAR(24) NOT NULL DEFAULT 'DRAFT', policy VARCHAR(20) NOT NULL DEFAULT 'MEMBER_FREE',
 coin_price INTEGER NOT NULL DEFAULT 0 CHECK (coin_price >= 0 AND coin_price <= 2),
 published_revision UUID, draft_html TEXT NOT NULL, draft_version INTEGER NOT NULL DEFAULT 0,
 review_note VARCHAR(2000), created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(story_id, sequence)
);
CREATE TABLE chapter_revisions (
 id UUID PRIMARY KEY, chapter_id UUID NOT NULL REFERENCES chapters(id), html_body TEXT NOT NULL,
 blocks_json TEXT NOT NULL, char_count INTEGER NOT NULL, checksum VARCHAR(64) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE wallets (
 user_id UUID PRIMARY KEY REFERENCES app_users(id), balance BIGINT NOT NULL DEFAULT 0 CHECK(balance >= 0)
);
CREATE TABLE topup_orders (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), package_id VARCHAR(30) NOT NULL,
 amount_vnd BIGINT NOT NULL, coins BIGINT NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
 idempotency_key VARCHAR(100) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id, idempotency_key)
);
CREATE TABLE ledger_transactions (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), kind VARCHAR(24) NOT NULL,
 coin_delta BIGINT NOT NULL, balance_after BIGINT NOT NULL, reference_key VARCHAR(250) NOT NULL UNIQUE,
 description VARCHAR(300) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ledger_user_time ON ledger_transactions(user_id,created_at);
CREATE TABLE ledger_entries (
 id UUID PRIMARY KEY, transaction_id UUID NOT NULL REFERENCES ledger_transactions(id),
 account_key VARCHAR(100) NOT NULL, signed_amount BIGINT NOT NULL
);
CREATE TABLE chapter_unlocks (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), chapter_id UUID NOT NULL REFERENCES chapters(id),
 ledger_transaction_id UUID NOT NULL REFERENCES ledger_transactions(id), price_paid BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,chapter_id)
);
CREATE TABLE library_items (
 user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,story_id)
);
CREATE TABLE reading_progress (
 user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 chapter_id UUID NOT NULL REFERENCES chapters(id), block_id VARCHAR(140), version INTEGER NOT NULL,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,story_id)
);
CREATE TABLE annotations (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), chapter_id UUID NOT NULL REFERENCES chapters(id),
 revision_id UUID NOT NULL REFERENCES chapter_revisions(id), anchors_json TEXT NOT NULL, note TEXT NOT NULL,
 color VARCHAR(20) NOT NULL, mutation_id UUID NOT NULL, deleted BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,mutation_id)
);
CREATE INDEX annotations_user_chapter ON annotations(user_id,chapter_id);
CREATE TABLE comments (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 body VARCHAR(2000) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE audit_events (
 id UUID PRIMARY KEY, actor_id UUID REFERENCES app_users(id), action VARCHAR(60) NOT NULL,
 target_id UUID NOT NULL, detail VARCHAR(2000), created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- ===== V2__separate_draft_titles.sql =====
ALTER TABLE chapters ADD COLUMN draft_title VARCHAR(200);
UPDATE chapters SET draft_title=title;
CREATE INDEX idx_stories_published_updated ON stories(status,updated_at,id);


-- ===== V3__catalog_search.sql =====
ALTER TABLE stories ADD COLUMN search_text VARCHAR(500);


-- ===== V4__registration_otp_and_tracking.sql =====
CREATE TABLE registration_challenges (
 id UUID PRIMARY KEY,
 email VARCHAR(254) NOT NULL,
 display_name VARCHAR(120) NOT NULL,
 password_hash VARCHAR(100) NOT NULL,
 otp_hash VARCHAR(64) NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
 consumed BOOLEAN NOT NULL DEFAULT FALSE,
 request_ip_hash VARCHAR(64) NOT NULL
);
CREATE INDEX idx_registration_email_created ON registration_challenges(email,created_at);
CREATE INDEX idx_registration_ip_created ON registration_challenges(request_ip_hash,created_at);
CREATE TABLE reading_events (
 id UUID PRIMARY KEY,
 session_id UUID NOT NULL,
 user_id UUID REFERENCES app_users(id),
 story_id UUID REFERENCES stories(id),
 chapter_id UUID REFERENCES chapters(id),
 event_type VARCHAR(30) NOT NULL,
 active_seconds INTEGER NOT NULL DEFAULT 0,
 progress_percent INTEGER NOT NULL DEFAULT 0,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_reading_events_story_time ON reading_events(story_id,created_at);
CREATE INDEX idx_reading_events_user_time ON reading_events(user_id,created_at);


-- ===== V5__ai_usage.sql =====
CREATE TABLE ai_requests (
 id UUID PRIMARY KEY,
 user_id UUID NOT NULL REFERENCES app_users(id),
 feature VARCHAR(30) NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ai_user_time ON ai_requests(user_id,created_at);


-- ===== V6__semantic_vectors.sql =====
CREATE TABLE story_embeddings (
 story_id UUID NOT NULL REFERENCES stories(id),
 model VARCHAR(120) NOT NULL,
 content_hash VARCHAR(64) NOT NULL,
 vector_json TEXT NOT NULL,
 updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(story_id,model)
);
CREATE TABLE search_embeddings (
 query_hash VARCHAR(64) NOT NULL,
 model VARCHAR(120) NOT NULL,
 vector_json TEXT NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(query_hash,model)
);


-- ===== V7__reference_cover_assets.sql =====
UPDATE stories SET cover_url='/covers/reference/hai-dua-tre.jpg' WHERE slug='hai-dua-tre' AND source_url IS NOT NULL;
UPDATE stories SET cover_url='/covers/reference/gio-lanh-dau-mua.jpg' WHERE slug='gio-lanh-dau-mua' AND source_url IS NOT NULL;
UPDATE stories SET cover_url='/covers/reference/duoi-bong-hoang-lan.jpg' WHERE slug='duoi-bong-hoang-lan' AND source_url IS NOT NULL;
UPDATE stories SET cover_url='/covers/reference/nha-me-le.jpg' WHERE slug='nha-me-le' AND source_url IS NOT NULL;
UPDATE stories SET cover_url='/covers/reference/song-chet-mac-bay.jpg' WHERE slug='song-chet-mac-bay' AND source_url IS NOT NULL;


-- ===== V8__login_rate_limits.sql =====
CREATE TABLE login_limits (
 key_hash VARCHAR(64) PRIMARY KEY,
 window_start TIMESTAMP WITH TIME ZONE NOT NULL,
 attempts INTEGER NOT NULL
);


-- ===== V9__reader_profiles.sql =====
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


-- ===== V10__profile_and_author_workspace.sql =====
ALTER TABLE app_users ADD COLUMN profile_details TEXT NOT NULL DEFAULT '{}';
CREATE TABLE author_story_notes (
 story_id UUID PRIMARY KEY REFERENCES stories(id),
 characters_text TEXT NOT NULL DEFAULT '',
 private_notes TEXT NOT NULL DEFAULT '',
 version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE author_follows (
 user_id UUID NOT NULL REFERENCES app_users(id),
 author_id UUID NOT NULL REFERENCES app_users(id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,author_id)
);


-- ===== V11__reader_center.sql =====
CREATE TABLE notification_reads (
 user_id UUID NOT NULL REFERENCES app_users(id), event_key VARCHAR(180) NOT NULL,
 read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,event_key)
);
CREATE TABLE favorite_stories (
 user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,story_id)
);
CREATE TABLE support_tickets (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id),
 subject VARCHAR(180) NOT NULL, body VARCHAR(1000) NOT NULL, category VARCHAR(40) NOT NULL,
 status VARCHAR(30) NOT NULL DEFAULT 'OPEN', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- ===== V12__story_ratings.sql =====
CREATE TABLE story_ratings (
 user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,story_id)
);


-- ===== V13__catalog_taxonomy.sql =====
CREATE TABLE catalog_taxonomy (
 id UUID PRIMARY KEY, kind VARCHAR(10) NOT NULL, name VARCHAR(80) NOT NULL,
 description VARCHAR(1000) NOT NULL DEFAULT '', icon VARCHAR(20) NOT NULL DEFAULT 'book',
 color VARCHAR(7) NOT NULL DEFAULT '#895685', version INTEGER NOT NULL DEFAULT 1,
 UNIQUE(kind,name)
);


-- ===== V14__editorial_review.sql =====
CREATE TABLE review_rounds (
 id UUID PRIMARY KEY, chapter_id UUID NOT NULL REFERENCES chapters(id), round_number INTEGER NOT NULL,
 draft_version INTEGER NOT NULL, title VARCHAR(200) NOT NULL, html_body TEXT NOT NULL, blocks_json TEXT NOT NULL,
 checksum VARCHAR(64) NOT NULL, status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED', summary VARCHAR(2000),
 reviewer_id UUID REFERENCES app_users(id), created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 decided_at TIMESTAMP, UNIQUE(chapter_id,round_number)
);
CREATE TABLE review_comments (
 id UUID PRIMARY KEY, round_id UUID NOT NULL REFERENCES review_rounds(id), reviewer_id UUID NOT NULL REFERENCES app_users(id),
 anchors_json TEXT NOT NULL, body VARCHAR(1500) NOT NULL, color VARCHAR(12) NOT NULL,
 author_reply VARCHAR(1500) NOT NULL DEFAULT '', addressed BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX review_rounds_chapter_time ON review_rounds(chapter_id,created_at);
CREATE INDEX review_comments_round ON review_comments(round_id,created_at);


-- ===== V15__sepay_payments.sql =====
ALTER TABLE topup_orders ADD COLUMN provider VARCHAR(12) NOT NULL DEFAULT 'MOCK';
ALTER TABLE topup_orders ADD COLUMN transfer_code VARCHAR(50) UNIQUE;
ALTER TABLE topup_orders ADD COLUMN expires_at TIMESTAMP;
ALTER TABLE topup_orders ADD COLUMN recipient_account VARCHAR(30);
ALTER TABLE topup_orders ADD COLUMN recipient_bank VARCHAR(40);
ALTER TABLE topup_orders ADD COLUMN recipient_name VARCHAR(120);
CREATE TABLE payment_webhook_receipts (
 provider VARCHAR(20) NOT NULL, transaction_id VARCHAR(100) NOT NULL, fingerprint VARCHAR(64) NOT NULL,
 order_id UUID REFERENCES topup_orders(id), amount_vnd BIGINT NOT NULL, bank_reference VARCHAR(180) UNIQUE,
 result VARCHAR(40) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(provider,transaction_id)
);
CREATE TABLE payment_webhook_locks (id INTEGER PRIMARY KEY);
INSERT INTO payment_webhook_locks(id) VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15);


-- ===== V16__author_earnings_and_withdrawals.sql =====
-- Historical reader coins are deliberately NOT marked cash-backed.
ALTER TABLE wallets ADD COLUMN cash_balance_coins BIGINT NOT NULL DEFAULT 0 CHECK(cash_balance_coins >= 0 AND cash_balance_coins <= balance);
CREATE TABLE author_wallets (
 user_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL CHECK(environment IN ('DEMO','LIVE')),
 available_vnd BIGINT NOT NULL DEFAULT 0 CHECK(available_vnd>=0), reserved_vnd BIGINT NOT NULL DEFAULT 0 CHECK(reserved_vnd>=0),
 total_paid_vnd BIGINT NOT NULL DEFAULT 0 CHECK(total_paid_vnd>=0), version BIGINT NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,environment)
);
CREATE TABLE author_earnings (
 id UUID PRIMARY KEY, unlock_id UUID NOT NULL UNIQUE REFERENCES chapter_unlocks(id), author_id UUID NOT NULL REFERENCES app_users(id),
 chapter_id UUID NOT NULL REFERENCES chapters(id), environment VARCHAR(8) NOT NULL CHECK(environment IN ('DEMO','LIVE')),
 coins_spent BIGINT NOT NULL CHECK(coins_spent>0), coin_value_vnd BIGINT NOT NULL CHECK(coin_value_vnd=1000),
 gross_vnd BIGINT NOT NULL CHECK(gross_vnd>0), author_rate_bp INTEGER NOT NULL CHECK(author_rate_bp=7000), platform_rate_bp INTEGER NOT NULL CHECK(platform_rate_bp=3000),
 author_vnd BIGINT NOT NULL CHECK(author_vnd>0), platform_vnd BIGINT NOT NULL CHECK(platform_vnd>=0),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(gross_vnd=author_vnd+platform_vnd), CHECK(gross_vnd=coins_spent*coin_value_vnd)
);
CREATE INDEX earnings_author_environment ON author_earnings(author_id,environment,created_at,id);
CREATE TABLE earning_ledger_transactions (
 id UUID PRIMARY KEY, author_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL,
 kind VARCHAR(20) NOT NULL, reference_key VARCHAR(180) NOT NULL UNIQUE, actor_id UUID REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE earning_ledger_entries (
 id UUID PRIMARY KEY, transaction_id UUID NOT NULL REFERENCES earning_ledger_transactions(id), account_key VARCHAR(150) NOT NULL,
 signed_amount_vnd BIGINT NOT NULL CHECK(signed_amount_vnd<>0)
);
CREATE INDEX earning_entries_transaction ON earning_ledger_entries(transaction_id);
CREATE TABLE author_bank_accounts (
 id UUID PRIMARY KEY, author_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL,
 bank_code VARCHAR(40) NOT NULL, holder_name VARCHAR(160) NOT NULL, account_ciphertext TEXT NOT NULL,
 account_masked VARCHAR(40) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','VERIFIED','REJECTED')),
 verified_by UUID REFERENCES app_users(id), created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE withdrawal_requests (
 id UUID PRIMARY KEY, author_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL,
 bank_account_id UUID NOT NULL REFERENCES author_bank_accounts(id), amount_vnd BIGINT NOT NULL CHECK(amount_vnd>=50000 AND MOD(amount_vnd,1000)=0),
 idempotency_key VARCHAR(100) NOT NULL, status VARCHAR(32) NOT NULL DEFAULT 'REQUESTED' CHECK(status IN ('REQUESTED','APPROVED','PROCESSING','RECONCILIATION_REQUIRED','PAID','REJECTED','CANCELLED')),
 reason VARCHAR(1000) NOT NULL DEFAULT '', approved_by UUID REFERENCES app_users(id), version BIGINT NOT NULL DEFAULT 0,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, paid_at TIMESTAMP WITH TIME ZONE,
 UNIQUE(author_id,idempotency_key)
);
CREATE INDEX withdrawal_author_environment ON withdrawal_requests(author_id,environment,created_at);
CREATE TABLE withdrawal_allocations (
 withdrawal_id UUID NOT NULL REFERENCES withdrawal_requests(id), earning_id UUID NOT NULL REFERENCES author_earnings(id),
 amount_vnd BIGINT NOT NULL CHECK(amount_vnd>0), status VARCHAR(12) NOT NULL CHECK(status IN ('RESERVED','PAID','RELEASED')),
 PRIMARY KEY(withdrawal_id,earning_id)
);
CREATE TABLE private_assets (
 id UUID PRIMARY KEY, owner_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL,
 ciphertext TEXT NOT NULL, mime_type VARCHAR(40) NOT NULL, checksum VARCHAR(64) NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE payout_attempts (
 id UUID PRIMARY KEY, withdrawal_id UUID NOT NULL UNIQUE REFERENCES withdrawal_requests(id), operator_id UUID NOT NULL REFERENCES app_users(id),
 status VARCHAR(20) NOT NULL CHECK(status IN ('PROCESSING','UNKNOWN','SUCCEEDED','FAILED')), bank_reference VARCHAR(180) UNIQUE,
 evidence_asset_id UUID REFERENCES private_assets(id), actual_amount_vnd BIGINT, confirmed_by UUID REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, confirmed_at TIMESTAMP WITH TIME ZONE
);


-- ===== V17__database_contract_relationships.sql =====
-- Structural contract v1: protect references without changing the service field names.
ALTER TABLE app_users ADD CONSTRAINT users_role_allowed CHECK(role IN ('USER','ADMIN'));
ALTER TABLE chapters ADD CONSTRAINT chapters_story_identity UNIQUE(story_id,id);
ALTER TABLE chapter_revisions ADD CONSTRAINT revisions_chapter_identity UNIQUE(chapter_id,id);
ALTER TABLE chapters ADD CONSTRAINT chapters_published_revision_same_chapter
 FOREIGN KEY(id,published_revision) REFERENCES chapter_revisions(chapter_id,id);
ALTER TABLE reading_progress ADD CONSTRAINT progress_chapter_same_story
 FOREIGN KEY(story_id,chapter_id) REFERENCES chapters(story_id,id);
ALTER TABLE annotations ADD CONSTRAINT annotations_revision_same_chapter
 FOREIGN KEY(chapter_id,revision_id) REFERENCES chapter_revisions(chapter_id,id);
ALTER TABLE author_bank_accounts ADD CONSTRAINT bank_owner_environment_identity UNIQUE(author_id,environment,id);
ALTER TABLE withdrawal_requests ADD CONSTRAINT withdrawal_bank_same_owner_environment
 FOREIGN KEY(author_id,environment,bank_account_id) REFERENCES author_bank_accounts(author_id,environment,id);
ALTER TABLE author_bank_accounts ADD CONSTRAINT bank_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE withdrawal_requests ADD CONSTRAINT withdrawal_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE earning_ledger_transactions ADD CONSTRAINT earning_ledger_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE private_assets ADD CONSTRAINT private_assets_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
CREATE INDEX idx_chapters_story_status_sequence ON chapters(story_id,status,sequence);
CREATE INDEX idx_revisions_chapter_time ON chapter_revisions(chapter_id,created_at,id);
CREATE INDEX idx_comments_story_time ON comments(story_id,created_at,id);
CREATE INDEX idx_stories_owner_updated ON stories(owner_id,updated_at,id);
CREATE INDEX idx_library_story ON library_items(story_id);
CREATE INDEX idx_favorites_story ON favorite_stories(story_id);
CREATE INDEX idx_unlocks_chapter ON chapter_unlocks(chapter_id);
CREATE INDEX idx_author_follows_author ON author_follows(author_id);
CREATE INDEX idx_banks_author_environment ON author_bank_accounts(author_id,environment);
CREATE INDEX idx_allocations_earning ON withdrawal_allocations(earning_id);
CREATE INDEX idx_support_user_time ON support_tickets(user_id,created_at,id);


-- ===== V18__wain_story_branding.sql =====
-- Brand-only data update. Database structure remains contract v1 / V17.
UPDATE app_users SET display_name='Quản trị Wain Story'
 WHERE role='ADMIN' AND display_name='Quản trị Mộng Thư Các';
UPDATE stories SET attribution=REPLACE(attribution,'bản demo Mộng Thư Các','bản demo Wain Story')
 WHERE slug='thanh-pho-sau-trang-giay' AND source_url IS NULL;


-- ===== V19__finance_permissions.sql =====
CREATE TABLE finance_permissions (
 user_id UUID NOT NULL REFERENCES app_users(id),
 permission VARCHAR(32) NOT NULL CHECK(permission IN ('VIEW','VERIFY_BANK','APPROVE','EXECUTE','RECONCILE')),
 granted_by UUID NOT NULL REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,permission)
);


-- ===== V20__account_security.sql =====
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


-- ===== V21__refunds_and_compensating_entries.sql =====
ALTER TABLE topup_orders ADD CONSTRAINT topup_owner_identity UNIQUE(user_id,id);
ALTER TABLE author_wallets ADD COLUMN recoverable_debt_vnd BIGINT NOT NULL DEFAULT 0 CHECK(recoverable_debt_vnd>=0);
ALTER TABLE author_earnings ADD COLUMN debt_recovered_vnd BIGINT NOT NULL DEFAULT 0 CHECK(debt_recovered_vnd>=0 AND debt_recovered_vnd<=author_vnd);
ALTER TABLE author_earnings ADD COLUMN adjusted_vnd BIGINT NOT NULL DEFAULT 0 CHECK(adjusted_vnd>=0 AND adjusted_vnd+debt_recovered_vnd<=author_vnd);
ALTER TABLE author_earnings ADD COLUMN reversed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE chapter_unlocks ADD COLUMN refunded_at TIMESTAMP WITH TIME ZONE;
CREATE TABLE coin_lots (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), topup_order_id UUID UNIQUE,
 environment VARCHAR(8) NOT NULL CHECK(environment IN ('DEMO','LIVE')),
 issued_coins BIGINT NOT NULL CHECK(issued_coins>0), remaining_coins BIGINT NOT NULL CHECK(remaining_coins>=0 AND remaining_coins<=issued_coins),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id,topup_order_id) REFERENCES topup_orders(user_id,id)
);
CREATE INDEX coin_lots_user_available ON coin_lots(user_id,environment,created_at,id);
-- Previously verified coins are spendable but are not automatically attributed to an old order for refunds.
INSERT INTO coin_lots(id,user_id,environment,issued_coins,remaining_coins)
 SELECT user_id,user_id,'LIVE',cash_balance_coins,cash_balance_coins FROM wallets WHERE cash_balance_coins>0;
CREATE TABLE coin_lot_spends (
 unlock_id UUID NOT NULL REFERENCES chapter_unlocks(id), lot_id UUID NOT NULL REFERENCES coin_lots(id),
 coins BIGINT NOT NULL CHECK(coins>0), returned BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(unlock_id,lot_id)
);
CREATE TABLE refund_requests (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), environment VARCHAR(8) NOT NULL CHECK(environment IN ('DEMO','LIVE')),
 topup_order_id UUID NOT NULL, lot_id UUID NOT NULL REFERENCES coin_lots(id), bank_account_id UUID NOT NULL,
 coins BIGINT NOT NULL CHECK(coins>0), amount_vnd BIGINT NOT NULL CHECK(amount_vnd=coins*1000),
 request_reason VARCHAR(1000) NOT NULL, reason VARCHAR(1000) NOT NULL, status VARCHAR(32) NOT NULL DEFAULT 'REQUESTED' CHECK(status IN ('REQUESTED','APPROVED','PROCESSING','RECONCILIATION_REQUIRED','PAID','REJECTED','CANCELLED')),
 idempotency_key VARCHAR(100) NOT NULL, approved_by UUID REFERENCES app_users(id), version BIGINT NOT NULL DEFAULT 0,
 bank_reference VARCHAR(180) UNIQUE, evidence_asset_id UUID REFERENCES private_assets(id), confirmed_by UUID REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, paid_at TIMESTAMP WITH TIME ZONE,
 UNIQUE(user_id,idempotency_key), FOREIGN KEY(user_id,topup_order_id) REFERENCES topup_orders(user_id,id),
 FOREIGN KEY(user_id,environment,bank_account_id) REFERENCES author_bank_accounts(author_id,environment,id)
);
CREATE INDEX refund_requests_user_time ON refund_requests(user_id,environment,created_at);
CREATE TABLE chapter_refunds (
 id UUID PRIMARY KEY, unlock_id UUID NOT NULL UNIQUE REFERENCES chapter_unlocks(id), author_earning_id UUID NOT NULL UNIQUE REFERENCES author_earnings(id),
 buyer_id UUID NOT NULL REFERENCES app_users(id), author_id UUID NOT NULL REFERENCES app_users(id),
 environment VARCHAR(8) NOT NULL, coins BIGINT NOT NULL CHECK(coins>0), gross_vnd BIGINT NOT NULL,
 author_reversed_vnd BIGINT NOT NULL, platform_reversed_vnd BIGINT NOT NULL, debt_created_vnd BIGINT NOT NULL CHECK(debt_created_vnd>=0),
 reason VARCHAR(1000) NOT NULL, actor_id UUID NOT NULL REFERENCES app_users(id), created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(gross_vnd=coins*1000 AND gross_vnd=author_reversed_vnd+platform_reversed_vnd)
);
CREATE TABLE earning_reversal_offsets (
 refund_id UUID NOT NULL REFERENCES chapter_refunds(id), earning_id UUID NOT NULL REFERENCES author_earnings(id),
 amount_vnd BIGINT NOT NULL CHECK(amount_vnd>0), PRIMARY KEY(refund_id,earning_id)
);
CREATE TABLE bank_transfer_references (
 reference VARCHAR(180) PRIMARY KEY, environment VARCHAR(8) NOT NULL CHECK(environment IN ('DEMO','LIVE')),
 withdrawal_id UUID REFERENCES withdrawal_requests(id), refund_id UUID REFERENCES refund_requests(id), actual_amount_vnd BIGINT NOT NULL CHECK(actual_amount_vnd>=0),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((withdrawal_id IS NOT NULL AND refund_id IS NULL) OR (withdrawal_id IS NULL AND refund_id IS NOT NULL))
);
INSERT INTO bank_transfer_references(reference,environment,withdrawal_id,actual_amount_vnd)
 SELECT p.bank_reference,r.environment,r.id,COALESCE(p.actual_amount_vnd,0) FROM payout_attempts p JOIN withdrawal_requests r ON r.id=p.withdrawal_id WHERE p.bank_reference IS NOT NULL;


-- ===== V22__community_support_and_notifications.sql =====
ALTER TABLE comments ADD COLUMN parent_id UUID;
ALTER TABLE comments ADD COLUMN mutation_id UUID;
ALTER TABLE comments ADD COLUMN deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE comments ADD CONSTRAINT comments_story_identity UNIQUE(story_id,id);
ALTER TABLE comments ADD CONSTRAINT comments_parent_same_story FOREIGN KEY(story_id,parent_id) REFERENCES comments(story_id,id);
ALTER TABLE comments ADD CONSTRAINT comments_not_own_parent CHECK(parent_id IS NULL OR parent_id<>id);
ALTER TABLE comments ADD CONSTRAINT comments_user_mutation UNIQUE(user_id,mutation_id);
CREATE INDEX comments_thread_time ON comments(story_id,parent_id,created_at,id);
CREATE TABLE comment_likes (
 comment_id UUID NOT NULL REFERENCES comments(id), user_id UUID NOT NULL REFERENCES app_users(id),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(comment_id,user_id)
);
CREATE TABLE user_notifications (
 id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES app_users(id), event_key VARCHAR(200) NOT NULL,
 category VARCHAR(20) NOT NULL, title VARCHAR(180) NOT NULL, body VARCHAR(2000) NOT NULL,
 href VARCHAR(300) NOT NULL, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 read_at TIMESTAMP WITH TIME ZONE, UNIQUE(user_id,event_key)
);
CREATE INDEX user_notifications_unread ON user_notifications(user_id,created_at,id);
ALTER TABLE support_tickets ADD COLUMN assigned_to UUID REFERENCES app_users(id);
ALTER TABLE support_tickets ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE support_tickets ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE support_tickets ADD COLUMN first_response_due_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE support_tickets ADD COLUMN first_response_at TIMESTAMP WITH TIME ZONE;
CREATE TABLE support_messages (
 id UUID PRIMARY KEY, ticket_id UUID NOT NULL REFERENCES support_tickets(id), author_id UUID NOT NULL REFERENCES app_users(id),
 body VARCHAR(4000) NOT NULL, mutation_id UUID NOT NULL, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 staff BOOLEAN NOT NULL DEFAULT FALSE,
 UNIQUE(ticket_id,author_id,mutation_id)
);
CREATE INDEX support_messages_ticket_time ON support_messages(ticket_id,created_at,id);
CREATE TABLE content_reports (
 id UUID PRIMARY KEY, reporter_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 target_kind VARCHAR(12) NOT NULL CHECK(target_kind IN ('STORY','CHAPTER','COMMENT')), chapter_id UUID, comment_id UUID,
 category VARCHAR(30) NOT NULL CHECK(category IN ('COPYRIGHT','SPAM','HARASSMENT','OTHER')), details VARCHAR(2000) NOT NULL,
 target_excerpt VARCHAR(2000), reported_revision_id UUID,
 status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','IN_REVIEW','RESOLVED','DISMISSED')),
 resolution VARCHAR(2000) NOT NULL DEFAULT '', reviewed_by UUID REFERENCES app_users(id), version INTEGER NOT NULL DEFAULT 0,
 mutation_id UUID NOT NULL, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(reporter_id,mutation_id),
 FOREIGN KEY(story_id,chapter_id) REFERENCES chapters(story_id,id),
 FOREIGN KEY(story_id,comment_id) REFERENCES comments(story_id,id),
 FOREIGN KEY(chapter_id,reported_revision_id) REFERENCES chapter_revisions(chapter_id,id),
 CHECK((target_kind='STORY' AND chapter_id IS NULL AND comment_id IS NULL) OR (target_kind='CHAPTER' AND chapter_id IS NOT NULL AND comment_id IS NULL) OR (target_kind='COMMENT' AND comment_id IS NOT NULL AND chapter_id IS NULL))
);
CREATE INDEX content_reports_queue ON content_reports(status,created_at,id);


-- ===== V23__volumes_and_scheduled_publication.sql =====
CREATE TABLE story_volumes (
 id UUID PRIMARY KEY, story_id UUID NOT NULL REFERENCES stories(id), title VARCHAR(200) NOT NULL,
 position INTEGER NOT NULL CHECK(position>0), version INTEGER NOT NULL DEFAULT 0,
 UNIQUE(story_id,id), UNIQUE(story_id,position)
);
ALTER TABLE chapters ADD COLUMN volume_id UUID;
ALTER TABLE chapters ADD CONSTRAINT chapter_volume_same_story FOREIGN KEY(story_id,volume_id) REFERENCES story_volumes(story_id,id);
ALTER TABLE chapters ADD COLUMN requested_publish_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE chapters ADD COLUMN publication_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE chapter_releases (
 id UUID PRIMARY KEY, chapter_id UUID NOT NULL REFERENCES chapters(id), revision_id UUID NOT NULL,
 title VARCHAR(200) NOT NULL, publish_at TIMESTAMP WITH TIME ZONE NOT NULL,
 approved_by UUID NOT NULL REFERENCES app_users(id), status VARCHAR(12) NOT NULL CHECK(status IN ('PENDING','PUBLISHED','CANCELLED')),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TIMESTAMP WITH TIME ZONE,
 FOREIGN KEY(chapter_id,revision_id) REFERENCES chapter_revisions(chapter_id,id), UNIQUE(revision_id)
);
CREATE INDEX chapter_releases_due ON chapter_releases(status,publish_at,id);


-- ===== V24__payment_reconciliation.sql =====
CREATE TABLE payment_credit_proposals (
 id UUID PRIMARY KEY, provider VARCHAR(20) NOT NULL DEFAULT 'SEPAY', transaction_id VARCHAR(100) NOT NULL,
 order_id UUID NOT NULL REFERENCES topup_orders(id), proposed_by UUID NOT NULL REFERENCES app_users(id),
 evidence_id UUID NOT NULL REFERENCES private_assets(id), reason VARCHAR(1000) NOT NULL,
 status VARCHAR(12) NOT NULL DEFAULT 'PROPOSED' CHECK(status IN ('PROPOSED','APPLIED','REJECTED')),
 reviewed_by UUID REFERENCES app_users(id), review_reason VARCHAR(1000) NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 0,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TIMESTAMP WITH TIME ZONE,
 FOREIGN KEY(provider,transaction_id) REFERENCES payment_webhook_receipts(provider,transaction_id),
 CHECK(reviewed_by IS NULL OR reviewed_by<>proposed_by)
);
CREATE INDEX payment_proposals_receipt ON payment_credit_proposals(provider,transaction_id,created_at);
CREATE INDEX author_income_time ON author_earnings(author_id,environment,created_at,id);


-- Flyway history mirrors the migrations executed above; checksums use Flyway's line-based CRC32.
CREATE TABLE public.flyway_schema_history (
 installed_rank INTEGER NOT NULL PRIMARY KEY,
 version VARCHAR(50), description VARCHAR(200) NOT NULL,
 type VARCHAR(20) NOT NULL, script VARCHAR(1000) NOT NULL,
 checksum INTEGER, installed_by VARCHAR(100) NOT NULL,
 installed_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 execution_time INTEGER NOT NULL, success BOOLEAN NOT NULL
);
CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history(success);
INSERT INTO public.flyway_schema_history
 (installed_rank,version,description,type,script,checksum,installed_by,execution_time,success) VALUES
(1,'1','initial schema','SQL','V1__initial_schema.sql',449802185,CURRENT_USER,0,TRUE),
(2,'2','separate draft titles','SQL','V2__separate_draft_titles.sql',280441009,CURRENT_USER,0,TRUE),
(3,'3','catalog search','SQL','V3__catalog_search.sql',-1744342112,CURRENT_USER,0,TRUE),
(4,'4','registration otp and tracking','SQL','V4__registration_otp_and_tracking.sql',905654477,CURRENT_USER,0,TRUE),
(5,'5','ai usage','SQL','V5__ai_usage.sql',1918541329,CURRENT_USER,0,TRUE),
(6,'6','semantic vectors','SQL','V6__semantic_vectors.sql',942212636,CURRENT_USER,0,TRUE),
(7,'7','reference cover assets','SQL','V7__reference_cover_assets.sql',169712080,CURRENT_USER,0,TRUE),
(8,'8','login rate limits','SQL','V8__login_rate_limits.sql',-707356242,CURRENT_USER,0,TRUE),
(9,'9','reader profiles','SQL','V9__reader_profiles.sql',650113553,CURRENT_USER,0,TRUE),
(10,'10','profile and author workspace','SQL','V10__profile_and_author_workspace.sql',-1690082686,CURRENT_USER,0,TRUE),
(11,'11','reader center','SQL','V11__reader_center.sql',-1536306574,CURRENT_USER,0,TRUE),
(12,'12','story ratings','SQL','V12__story_ratings.sql',-2129654872,CURRENT_USER,0,TRUE),
(13,'13','catalog taxonomy','SQL','V13__catalog_taxonomy.sql',-346367591,CURRENT_USER,0,TRUE),
(14,'14','editorial review','SQL','V14__editorial_review.sql',150537535,CURRENT_USER,0,TRUE),
(15,'15','sepay payments','SQL','V15__sepay_payments.sql',-1225126038,CURRENT_USER,0,TRUE),
(16,'16','author earnings and withdrawals','SQL','V16__author_earnings_and_withdrawals.sql',-1052722061,CURRENT_USER,0,TRUE),
(17,'17','database contract relationships','SQL','V17__database_contract_relationships.sql',1219397123,CURRENT_USER,0,TRUE),
(18,'18','wain story branding','SQL','V18__wain_story_branding.sql',1897074924,CURRENT_USER,0,TRUE),
(19,'19','finance permissions','SQL','V19__finance_permissions.sql',-75546326,CURRENT_USER,0,TRUE),
(20,'20','account security','SQL','V20__account_security.sql',-452165585,CURRENT_USER,0,TRUE),
(21,'21','refunds and compensating entries','SQL','V21__refunds_and_compensating_entries.sql',1784862950,CURRENT_USER,0,TRUE),
(22,'22','community support and notifications','SQL','V22__community_support_and_notifications.sql',-644223460,CURRENT_USER,0,TRUE),
(23,'23','volumes and scheduled publication','SQL','V23__volumes_and_scheduled_publication.sql',-875097792,CURRENT_USER,0,TRUE),
(24,'24','payment reconciliation','SQL','V24__payment_reconciliation.sql',-450688290,CURRENT_USER,0,TRUE);
COMMIT;
