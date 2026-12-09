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
