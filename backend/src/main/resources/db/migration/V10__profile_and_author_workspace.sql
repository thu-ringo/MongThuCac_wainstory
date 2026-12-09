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
