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
