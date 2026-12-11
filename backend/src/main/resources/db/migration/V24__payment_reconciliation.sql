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
