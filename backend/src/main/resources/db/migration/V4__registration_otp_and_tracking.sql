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
