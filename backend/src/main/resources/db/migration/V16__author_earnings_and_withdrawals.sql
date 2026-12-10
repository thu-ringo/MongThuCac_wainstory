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
