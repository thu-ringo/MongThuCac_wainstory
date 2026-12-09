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
