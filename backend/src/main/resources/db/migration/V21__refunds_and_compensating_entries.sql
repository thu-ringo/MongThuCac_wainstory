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
