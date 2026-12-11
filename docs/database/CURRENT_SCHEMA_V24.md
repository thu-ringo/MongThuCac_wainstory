# Cấu trúc hiện hành V24 — Wain Story

Đối chiếu PostgreSQL 17: **64 bảng nghiệp vụ, 485 trường, 116 khóa ngoại**, không tính Flyway. Baseline V17 được giữ nguyên để tra cứu lịch sử; tài liệu này và migrations V1–V24 mô tả cấu trúc chạy hiện tại. Không xuất dữ liệu tài khoản hoặc giao dịch.

## account_sessions

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| token_hash | character varying(64) | NO |  |
| security_version | bigint | NO |  |
| role_snapshot | character varying(20) | NO |  |
| user_agent | character varying(240) | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| last_seen_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| expires_at | timestamp with time zone | NO |  |
| revoked_at | timestamp with time zone | YES |  |

## ai_requests

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| feature | character varying(30) | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## annotations

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| revision_id | uuid | NO |  |
| anchors_json | text | NO |  |
| note | text | NO |  |
| color | character varying(20) | NO |  |
| mutation_id | uuid | NO |  |
| deleted | boolean | NO | false |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## app_users

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| email | character varying(320) | NO |  |
| password_hash | character varying(100) | NO |  |
| display_name | character varying(120) | NO |  |
| role | character varying(20) | NO | 'USER'::character varying |
| author_bio | text | YES |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| user_handle | character varying(24) | YES |  |
| handle_changed_at | timestamp with time zone | YES |  |
| avatar_url | character varying(500) | YES |  |
| location | character varying(80) | NO | ''::character varying |
| profile_version | integer | NO | 0 |
| profile_details | text | NO | '{}'::text |
| security_version | bigint | NO | 0 |

## audit_events

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| actor_id | uuid | YES |  |
| action | character varying(60) | NO |  |
| target_id | uuid | NO |  |
| detail | character varying(2000) | YES |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## author_bank_accounts

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| author_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| bank_code | character varying(40) | NO |  |
| holder_name | character varying(160) | NO |  |
| account_ciphertext | text | NO |  |
| account_masked | character varying(40) | NO |  |
| status | character varying(20) | NO | 'PENDING'::character varying |
| verified_by | uuid | YES |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## author_earnings

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| unlock_id | uuid | NO |  |
| author_id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| coins_spent | bigint | NO |  |
| coin_value_vnd | bigint | NO |  |
| gross_vnd | bigint | NO |  |
| author_rate_bp | integer | NO |  |
| platform_rate_bp | integer | NO |  |
| author_vnd | bigint | NO |  |
| platform_vnd | bigint | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| debt_recovered_vnd | bigint | NO | 0 |
| adjusted_vnd | bigint | NO | 0 |
| reversed_at | timestamp with time zone | YES |  |

## author_follows

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| author_id | uuid | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## author_story_notes

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| story_id | uuid | NO |  |
| characters_text | text | NO | ''::text |
| private_notes | text | NO | ''::text |
| version | integer | NO | 0 |

## author_wallets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| available_vnd | bigint | NO | 0 |
| reserved_vnd | bigint | NO | 0 |
| total_paid_vnd | bigint | NO | 0 |
| version | bigint | NO | 0 |
| recoverable_debt_vnd | bigint | NO | 0 |

## avatar_assets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| owner_id | uuid | NO |  |
| file_name | character varying(100) | NO |  |
| width | integer | NO |  |
| height | integer | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## bank_transfer_references

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| reference | character varying(180) | NO |  |
| environment | character varying(8) | NO |  |
| withdrawal_id | uuid | YES |  |
| refund_id | uuid | YES |  |
| actual_amount_vnd | bigint | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## catalog_taxonomy

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| kind | character varying(10) | NO |  |
| name | character varying(80) | NO |  |
| description | character varying(1000) | NO | ''::character varying |
| icon | character varying(20) | NO | 'book'::character varying |
| color | character varying(7) | NO | '#895685'::character varying |
| version | integer | NO | 1 |

## chapter_refunds

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| unlock_id | uuid | NO |  |
| author_earning_id | uuid | NO |  |
| buyer_id | uuid | NO |  |
| author_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| coins | bigint | NO |  |
| gross_vnd | bigint | NO |  |
| author_reversed_vnd | bigint | NO |  |
| platform_reversed_vnd | bigint | NO |  |
| debt_created_vnd | bigint | NO |  |
| reason | character varying(1000) | NO |  |
| actor_id | uuid | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## chapter_releases

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| revision_id | uuid | NO |  |
| title | character varying(200) | NO |  |
| publish_at | timestamp with time zone | NO |  |
| approved_by | uuid | NO |  |
| status | character varying(12) | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| completed_at | timestamp with time zone | YES |  |

## chapter_revisions

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| html_body | text | NO |  |
| blocks_json | text | NO |  |
| char_count | integer | NO |  |
| checksum | character varying(64) | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## chapter_unlocks

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| ledger_transaction_id | uuid | NO |  |
| price_paid | bigint | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| refunded_at | timestamp with time zone | YES |  |

## chapters

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| story_id | uuid | NO |  |
| sequence | integer | NO |  |
| title | character varying(200) | NO |  |
| status | character varying(24) | NO | 'DRAFT'::character varying |
| review_status | character varying(24) | NO | 'DRAFT'::character varying |
| policy | character varying(20) | NO | 'MEMBER_FREE'::character varying |
| coin_price | integer | NO | 0 |
| published_revision | uuid | YES |  |
| draft_html | text | NO |  |
| draft_version | integer | NO | 0 |
| review_note | character varying(2000) | YES |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| updated_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| draft_title | character varying(200) | YES |  |
| volume_id | uuid | YES |  |
| requested_publish_at | timestamp with time zone | YES |  |
| publication_version | integer | NO | 0 |

## coin_lot_spends

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| unlock_id | uuid | NO |  |
| lot_id | uuid | NO |  |
| coins | bigint | NO |  |
| returned | boolean | NO | false |

## coin_lots

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| topup_order_id | uuid | YES |  |
| environment | character varying(8) | NO |  |
| issued_coins | bigint | NO |  |
| remaining_coins | bigint | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## comment_likes

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| comment_id | uuid | NO |  |
| user_id | uuid | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## comments

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| story_id | uuid | NO |  |
| body | character varying(2000) | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| parent_id | uuid | YES |  |
| mutation_id | uuid | YES |  |
| deleted | boolean | NO | false |

## content_reports

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| reporter_id | uuid | NO |  |
| story_id | uuid | NO |  |
| target_kind | character varying(12) | NO |  |
| chapter_id | uuid | YES |  |
| comment_id | uuid | YES |  |
| category | character varying(30) | NO |  |
| details | character varying(2000) | NO |  |
| target_excerpt | character varying(2000) | YES |  |
| reported_revision_id | uuid | YES |  |
| status | character varying(20) | NO | 'OPEN'::character varying |
| resolution | character varying(2000) | NO | ''::character varying |
| reviewed_by | uuid | YES |  |
| version | integer | NO | 0 |
| mutation_id | uuid | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| updated_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## cover_assets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| owner_id | uuid | NO |  |
| file_name | character varying(100) | NO |  |
| width | integer | NO |  |
| height | integer | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## earning_ledger_entries

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| transaction_id | uuid | NO |  |
| account_key | character varying(150) | NO |  |
| signed_amount_vnd | bigint | NO |  |

## earning_ledger_transactions

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| author_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| kind | character varying(20) | NO |  |
| reference_key | character varying(180) | NO |  |
| actor_id | uuid | YES |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## earning_reversal_offsets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| refund_id | uuid | NO |  |
| earning_id | uuid | NO |  |
| amount_vnd | bigint | NO |  |

## favorite_stories

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| story_id | uuid | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## finance_permissions

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| permission | character varying(32) | NO |  |
| granted_by | uuid | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## ledger_entries

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| transaction_id | uuid | NO |  |
| account_key | character varying(100) | NO |  |
| signed_amount | bigint | NO |  |

## ledger_transactions

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| kind | character varying(24) | NO |  |
| coin_delta | bigint | NO |  |
| balance_after | bigint | NO |  |
| reference_key | character varying(250) | NO |  |
| description | character varying(300) | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## library_items

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| story_id | uuid | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## login_limits

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| key_hash | character varying(64) | NO |  |
| window_start | timestamp with time zone | NO |  |
| attempts | integer | NO |  |

## mail_outbox

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| recipient | character varying(320) | NO |  |
| subject | character varying(200) | NO |  |
| body_ciphertext | text | NO |  |
| status | character varying(16) | NO | 'PENDING'::character varying |
| attempts | integer | NO | 0 |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| next_attempt_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| lease_until | timestamp with time zone | YES |  |
| sent_at | timestamp with time zone | YES |  |

## mfa_credentials

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| secret_ciphertext | text | YES |  |
| pending_ciphertext | text | YES |  |
| pending_expires_at | timestamp with time zone | YES |  |
| enabled | boolean | NO | false |
| last_counter | bigint | NO | '-1'::integer |
| enabled_at | timestamp with time zone | YES |  |

## mfa_recovery_codes

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| code_hash | character varying(64) | NO |  |
| used_at | timestamp with time zone | YES |  |

## notification_reads

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| event_key | character varying(180) | NO |  |
| read_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## password_resets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | YES |  |
| email | character varying(320) | NO |  |
| otp_hash | character varying(64) | NO |  |
| attempts | integer | NO | 0 |
| consumed | boolean | NO | false |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| expires_at | timestamp with time zone | NO |  |

## payment_credit_proposals

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| provider | character varying(20) | NO | 'SEPAY'::character varying |
| transaction_id | character varying(100) | NO |  |
| order_id | uuid | NO |  |
| proposed_by | uuid | NO |  |
| evidence_id | uuid | NO |  |
| reason | character varying(1000) | NO |  |
| status | character varying(12) | NO | 'PROPOSED'::character varying |
| reviewed_by | uuid | YES |  |
| review_reason | character varying(1000) | NO | ''::character varying |
| version | integer | NO | 0 |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| reviewed_at | timestamp with time zone | YES |  |

## payment_webhook_locks

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | integer | NO |  |

## payment_webhook_receipts

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| provider | character varying(20) | NO |  |
| transaction_id | character varying(100) | NO |  |
| fingerprint | character varying(64) | NO |  |
| order_id | uuid | YES |  |
| amount_vnd | bigint | NO |  |
| bank_reference | character varying(180) | YES |  |
| result | character varying(40) | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## payout_attempts

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| withdrawal_id | uuid | NO |  |
| operator_id | uuid | NO |  |
| status | character varying(20) | NO |  |
| bank_reference | character varying(180) | YES |  |
| evidence_asset_id | uuid | YES |  |
| actual_amount_vnd | bigint | YES |  |
| confirmed_by | uuid | YES |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| confirmed_at | timestamp with time zone | YES |  |

## private_assets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| owner_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| ciphertext | text | NO |  |
| mime_type | character varying(40) | NO |  |
| checksum | character varying(64) | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## reading_events

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| session_id | uuid | NO |  |
| user_id | uuid | YES |  |
| story_id | uuid | YES |  |
| chapter_id | uuid | YES |  |
| event_type | character varying(30) | NO |  |
| active_seconds | integer | NO | 0 |
| progress_percent | integer | NO | 0 |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## reading_progress

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| story_id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| block_id | character varying(140) | YES |  |
| version | integer | NO |  |
| updated_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## refund_requests

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| topup_order_id | uuid | NO |  |
| lot_id | uuid | NO |  |
| bank_account_id | uuid | NO |  |
| coins | bigint | NO |  |
| amount_vnd | bigint | NO |  |
| request_reason | character varying(1000) | NO |  |
| reason | character varying(1000) | NO |  |
| status | character varying(32) | NO | 'REQUESTED'::character varying |
| idempotency_key | character varying(100) | NO |  |
| approved_by | uuid | YES |  |
| version | bigint | NO | 0 |
| bank_reference | character varying(180) | YES |  |
| evidence_asset_id | uuid | YES |  |
| confirmed_by | uuid | YES |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| paid_at | timestamp with time zone | YES |  |

## registration_challenges

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| email | character varying(254) | NO |  |
| display_name | character varying(120) | NO |  |
| password_hash | character varying(100) | NO |  |
| otp_hash | character varying(64) | NO |  |
| attempts | integer | NO | 0 |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| expires_at | timestamp with time zone | NO |  |
| consumed | boolean | NO | false |
| request_ip_hash | character varying(64) | NO |  |

## review_comments

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| round_id | uuid | NO |  |
| reviewer_id | uuid | NO |  |
| anchors_json | text | NO |  |
| body | character varying(1500) | NO |  |
| color | character varying(12) | NO |  |
| author_reply | character varying(1500) | NO | ''::character varying |
| addressed | boolean | NO | false |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## review_rounds

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| chapter_id | uuid | NO |  |
| round_number | integer | NO |  |
| draft_version | integer | NO |  |
| title | character varying(200) | NO |  |
| html_body | text | NO |  |
| blocks_json | text | NO |  |
| checksum | character varying(64) | NO |  |
| status | character varying(30) | NO | 'SUBMITTED'::character varying |
| summary | character varying(2000) | YES |  |
| reviewer_id | uuid | YES |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| decided_at | timestamp without time zone | YES |  |

## search_embeddings

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| query_hash | character varying(64) | NO |  |
| model | character varying(120) | NO |  |
| vector_json | text | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## security_rate_locks

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | integer | NO |  |

## stories

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| slug | character varying(220) | NO |  |
| owner_id | uuid | NO |  |
| title | character varying(200) | NO |  |
| author_name | character varying(120) | NO |  |
| synopsis | character varying(2000) | NO |  |
| genre | character varying(80) | NO |  |
| cover_url | character varying(300) | NO |  |
| status | character varying(20) | NO |  |
| monetized | boolean | NO | false |
| source_url | character varying(800) | YES |  |
| attribution | text | YES |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| updated_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| search_text | character varying(500) | YES |  |

## story_embeddings

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| story_id | uuid | NO |  |
| model | character varying(120) | NO |  |
| content_hash | character varying(64) | NO |  |
| vector_json | text | NO |  |
| updated_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## story_ratings

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| story_id | uuid | NO |  |
| stars | integer | NO |  |
| updated_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |

## story_volumes

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| story_id | uuid | NO |  |
| title | character varying(200) | NO |  |
| position | integer | NO |  |
| version | integer | NO | 0 |

## support_messages

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| ticket_id | uuid | NO |  |
| author_id | uuid | NO |  |
| body | character varying(4000) | NO |  |
| mutation_id | uuid | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| staff | boolean | NO | false |

## support_tickets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| subject | character varying(180) | NO |  |
| body | character varying(1000) | NO |  |
| category | character varying(40) | NO |  |
| status | character varying(30) | NO | 'OPEN'::character varying |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| assigned_to | uuid | YES |  |
| version | integer | NO | 0 |
| updated_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| first_response_due_at | timestamp with time zone | YES |  |
| first_response_at | timestamp with time zone | YES |  |

## topup_orders

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| package_id | character varying(30) | NO |  |
| amount_vnd | bigint | NO |  |
| coins | bigint | NO |  |
| status | character varying(24) | NO | 'PENDING'::character varying |
| idempotency_key | character varying(100) | NO |  |
| created_at | timestamp without time zone | NO | CURRENT_TIMESTAMP |
| provider | character varying(12) | NO | 'MOCK'::character varying |
| transfer_code | character varying(50) | YES |  |
| expires_at | timestamp without time zone | YES |  |
| recipient_account | character varying(30) | YES |  |
| recipient_bank | character varying(40) | YES |  |
| recipient_name | character varying(120) | YES |  |

## transaction_authorizations

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| token_hash | character varying(64) | NO |  |
| intent | character varying(40) | NO |  |
| context_hash | character varying(64) | NO |  |
| session_hash | character varying(64) | NO |  |
| security_version | bigint | NO |  |
| expires_at | timestamp with time zone | NO |  |
| consumed_at | timestamp with time zone | YES |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |

## user_interests

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| genre | character varying(50) | NO |  |

## user_notifications

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| user_id | uuid | NO |  |
| event_key | character varying(200) | NO |  |
| category | character varying(20) | NO |  |
| title | character varying(180) | NO |  |
| body | character varying(2000) | NO |  |
| href | character varying(300) | NO |  |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| read_at | timestamp with time zone | YES |  |

## wallets

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| user_id | uuid | NO |  |
| balance | bigint | NO | 0 |
| cash_balance_coins | bigint | NO | 0 |

## withdrawal_allocations

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| withdrawal_id | uuid | NO |  |
| earning_id | uuid | NO |  |
| amount_vnd | bigint | NO |  |
| status | character varying(12) | NO |  |

## withdrawal_requests

| Trường | Kiểu | NULL | Mặc định |
| --- | --- | --- | --- |
| id | uuid | NO |  |
| author_id | uuid | NO |  |
| environment | character varying(8) | NO |  |
| bank_account_id | uuid | NO |  |
| amount_vnd | bigint | NO |  |
| idempotency_key | character varying(100) | NO |  |
| status | character varying(32) | NO | 'REQUESTED'::character varying |
| reason | character varying(1000) | NO | ''::character varying |
| approved_by | uuid | YES |  |
| version | bigint | NO | 0 |
| created_at | timestamp with time zone | NO | CURRENT_TIMESTAMP |
| paid_at | timestamp with time zone | YES |  |

## Quan hệ và ràng buộc tham chiếu

| Bảng con | Bảng cha | Ràng buộc |
| --- | --- | --- |
| account_sessions | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| ai_requests | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| annotations | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| annotations | chapter_revisions | `FOREIGN KEY (revision_id) REFERENCES chapter_revisions(id)` |
| annotations | chapter_revisions | `FOREIGN KEY (chapter_id, revision_id) REFERENCES chapter_revisions(chapter_id, id)` |
| annotations | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| audit_events | app_users | `FOREIGN KEY (actor_id) REFERENCES app_users(id)` |
| author_bank_accounts | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| author_bank_accounts | app_users | `FOREIGN KEY (verified_by) REFERENCES app_users(id)` |
| author_earnings | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| author_earnings | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| author_earnings | chapter_unlocks | `FOREIGN KEY (unlock_id) REFERENCES chapter_unlocks(id)` |
| author_follows | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| author_follows | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| author_story_notes | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| author_wallets | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| avatar_assets | app_users | `FOREIGN KEY (owner_id) REFERENCES app_users(id)` |
| bank_transfer_references | refund_requests | `FOREIGN KEY (refund_id) REFERENCES refund_requests(id)` |
| bank_transfer_references | withdrawal_requests | `FOREIGN KEY (withdrawal_id) REFERENCES withdrawal_requests(id)` |
| chapter_refunds | app_users | `FOREIGN KEY (actor_id) REFERENCES app_users(id)` |
| chapter_refunds | author_earnings | `FOREIGN KEY (author_earning_id) REFERENCES author_earnings(id)` |
| chapter_refunds | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| chapter_refunds | app_users | `FOREIGN KEY (buyer_id) REFERENCES app_users(id)` |
| chapter_refunds | chapter_unlocks | `FOREIGN KEY (unlock_id) REFERENCES chapter_unlocks(id)` |
| chapter_releases | app_users | `FOREIGN KEY (approved_by) REFERENCES app_users(id)` |
| chapter_releases | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| chapter_releases | chapter_revisions | `FOREIGN KEY (chapter_id, revision_id) REFERENCES chapter_revisions(chapter_id, id)` |
| chapter_revisions | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| chapter_unlocks | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| chapter_unlocks | ledger_transactions | `FOREIGN KEY (ledger_transaction_id) REFERENCES ledger_transactions(id)` |
| chapter_unlocks | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| chapters | story_volumes | `FOREIGN KEY (story_id, volume_id) REFERENCES story_volumes(story_id, id)` |
| chapters | chapter_revisions | `FOREIGN KEY (id, published_revision) REFERENCES chapter_revisions(chapter_id, id)` |
| chapters | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| coin_lot_spends | coin_lots | `FOREIGN KEY (lot_id) REFERENCES coin_lots(id)` |
| coin_lot_spends | chapter_unlocks | `FOREIGN KEY (unlock_id) REFERENCES chapter_unlocks(id)` |
| coin_lots | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| coin_lots | topup_orders | `FOREIGN KEY (user_id, topup_order_id) REFERENCES topup_orders(user_id, id)` |
| comment_likes | comments | `FOREIGN KEY (comment_id) REFERENCES comments(id)` |
| comment_likes | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| comments | comments | `FOREIGN KEY (story_id, parent_id) REFERENCES comments(story_id, id)` |
| comments | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| comments | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| content_reports | chapter_revisions | `FOREIGN KEY (chapter_id, reported_revision_id) REFERENCES chapter_revisions(chapter_id, id)` |
| content_reports | app_users | `FOREIGN KEY (reporter_id) REFERENCES app_users(id)` |
| content_reports | app_users | `FOREIGN KEY (reviewed_by) REFERENCES app_users(id)` |
| content_reports | chapters | `FOREIGN KEY (story_id, chapter_id) REFERENCES chapters(story_id, id)` |
| content_reports | comments | `FOREIGN KEY (story_id, comment_id) REFERENCES comments(story_id, id)` |
| content_reports | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| cover_assets | app_users | `FOREIGN KEY (owner_id) REFERENCES app_users(id)` |
| earning_ledger_entries | earning_ledger_transactions | `FOREIGN KEY (transaction_id) REFERENCES earning_ledger_transactions(id)` |
| earning_ledger_transactions | app_users | `FOREIGN KEY (actor_id) REFERENCES app_users(id)` |
| earning_ledger_transactions | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| earning_reversal_offsets | author_earnings | `FOREIGN KEY (earning_id) REFERENCES author_earnings(id)` |
| earning_reversal_offsets | chapter_refunds | `FOREIGN KEY (refund_id) REFERENCES chapter_refunds(id)` |
| favorite_stories | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| favorite_stories | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| finance_permissions | app_users | `FOREIGN KEY (granted_by) REFERENCES app_users(id)` |
| finance_permissions | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| ledger_entries | ledger_transactions | `FOREIGN KEY (transaction_id) REFERENCES ledger_transactions(id)` |
| ledger_transactions | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| library_items | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| library_items | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| mfa_credentials | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| mfa_recovery_codes | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| notification_reads | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| password_resets | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| payment_credit_proposals | private_assets | `FOREIGN KEY (evidence_id) REFERENCES private_assets(id)` |
| payment_credit_proposals | topup_orders | `FOREIGN KEY (order_id) REFERENCES topup_orders(id)` |
| payment_credit_proposals | app_users | `FOREIGN KEY (proposed_by) REFERENCES app_users(id)` |
| payment_credit_proposals | payment_webhook_receipts | `FOREIGN KEY (provider, transaction_id) REFERENCES payment_webhook_receipts(provider, transaction_id)` |
| payment_credit_proposals | app_users | `FOREIGN KEY (reviewed_by) REFERENCES app_users(id)` |
| payment_webhook_receipts | topup_orders | `FOREIGN KEY (order_id) REFERENCES topup_orders(id)` |
| payout_attempts | app_users | `FOREIGN KEY (confirmed_by) REFERENCES app_users(id)` |
| payout_attempts | private_assets | `FOREIGN KEY (evidence_asset_id) REFERENCES private_assets(id)` |
| payout_attempts | app_users | `FOREIGN KEY (operator_id) REFERENCES app_users(id)` |
| payout_attempts | withdrawal_requests | `FOREIGN KEY (withdrawal_id) REFERENCES withdrawal_requests(id)` |
| private_assets | app_users | `FOREIGN KEY (owner_id) REFERENCES app_users(id)` |
| reading_events | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| reading_events | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| reading_events | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| reading_progress | chapters | `FOREIGN KEY (story_id, chapter_id) REFERENCES chapters(story_id, id)` |
| reading_progress | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| reading_progress | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| reading_progress | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| refund_requests | app_users | `FOREIGN KEY (approved_by) REFERENCES app_users(id)` |
| refund_requests | app_users | `FOREIGN KEY (confirmed_by) REFERENCES app_users(id)` |
| refund_requests | private_assets | `FOREIGN KEY (evidence_asset_id) REFERENCES private_assets(id)` |
| refund_requests | coin_lots | `FOREIGN KEY (lot_id) REFERENCES coin_lots(id)` |
| refund_requests | author_bank_accounts | `FOREIGN KEY (user_id, environment, bank_account_id) REFERENCES author_bank_accounts(author_id, environment, id)` |
| refund_requests | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| refund_requests | topup_orders | `FOREIGN KEY (user_id, topup_order_id) REFERENCES topup_orders(user_id, id)` |
| review_comments | app_users | `FOREIGN KEY (reviewer_id) REFERENCES app_users(id)` |
| review_comments | review_rounds | `FOREIGN KEY (round_id) REFERENCES review_rounds(id)` |
| review_rounds | chapters | `FOREIGN KEY (chapter_id) REFERENCES chapters(id)` |
| review_rounds | app_users | `FOREIGN KEY (reviewer_id) REFERENCES app_users(id)` |
| stories | app_users | `FOREIGN KEY (owner_id) REFERENCES app_users(id)` |
| story_embeddings | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| story_ratings | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| story_ratings | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| story_volumes | stories | `FOREIGN KEY (story_id) REFERENCES stories(id)` |
| support_messages | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| support_messages | support_tickets | `FOREIGN KEY (ticket_id) REFERENCES support_tickets(id)` |
| support_tickets | app_users | `FOREIGN KEY (assigned_to) REFERENCES app_users(id)` |
| support_tickets | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| topup_orders | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| transaction_authorizations | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| user_interests | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| user_notifications | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| wallets | app_users | `FOREIGN KEY (user_id) REFERENCES app_users(id)` |
| withdrawal_allocations | author_earnings | `FOREIGN KEY (earning_id) REFERENCES author_earnings(id)` |
| withdrawal_allocations | withdrawal_requests | `FOREIGN KEY (withdrawal_id) REFERENCES withdrawal_requests(id)` |
| withdrawal_requests | author_bank_accounts | `FOREIGN KEY (author_id, environment, bank_account_id) REFERENCES author_bank_accounts(author_id, environment, id)` |
| withdrawal_requests | app_users | `FOREIGN KEY (approved_by) REFERENCES app_users(id)` |
| withdrawal_requests | app_users | `FOREIGN KEY (author_id) REFERENCES app_users(id)` |
| withdrawal_requests | author_bank_accounts | `FOREIGN KEY (bank_account_id) REFERENCES author_bank_accounts(id)` |
