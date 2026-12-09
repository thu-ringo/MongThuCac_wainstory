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
