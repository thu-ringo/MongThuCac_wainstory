-- Structural contract v1: protect references without changing the service field names.
ALTER TABLE app_users ADD CONSTRAINT users_role_allowed CHECK(role IN ('USER','ADMIN'));
ALTER TABLE chapters ADD CONSTRAINT chapters_story_identity UNIQUE(story_id,id);
ALTER TABLE chapter_revisions ADD CONSTRAINT revisions_chapter_identity UNIQUE(chapter_id,id);
ALTER TABLE chapters ADD CONSTRAINT chapters_published_revision_same_chapter
 FOREIGN KEY(id,published_revision) REFERENCES chapter_revisions(chapter_id,id);
ALTER TABLE reading_progress ADD CONSTRAINT progress_chapter_same_story
 FOREIGN KEY(story_id,chapter_id) REFERENCES chapters(story_id,id);
ALTER TABLE annotations ADD CONSTRAINT annotations_revision_same_chapter
 FOREIGN KEY(chapter_id,revision_id) REFERENCES chapter_revisions(chapter_id,id);
ALTER TABLE author_bank_accounts ADD CONSTRAINT bank_owner_environment_identity UNIQUE(author_id,environment,id);
ALTER TABLE withdrawal_requests ADD CONSTRAINT withdrawal_bank_same_owner_environment
 FOREIGN KEY(author_id,environment,bank_account_id) REFERENCES author_bank_accounts(author_id,environment,id);
ALTER TABLE author_bank_accounts ADD CONSTRAINT bank_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE withdrawal_requests ADD CONSTRAINT withdrawal_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE earning_ledger_transactions ADD CONSTRAINT earning_ledger_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
ALTER TABLE private_assets ADD CONSTRAINT private_assets_environment_allowed CHECK(environment IN ('DEMO','LIVE'));
CREATE INDEX idx_chapters_story_status_sequence ON chapters(story_id,status,sequence);
CREATE INDEX idx_revisions_chapter_time ON chapter_revisions(chapter_id,created_at,id);
CREATE INDEX idx_comments_story_time ON comments(story_id,created_at,id);
CREATE INDEX idx_stories_owner_updated ON stories(owner_id,updated_at,id);
CREATE INDEX idx_library_story ON library_items(story_id);
CREATE INDEX idx_favorites_story ON favorite_stories(story_id);
CREATE INDEX idx_unlocks_chapter ON chapter_unlocks(chapter_id);
CREATE INDEX idx_author_follows_author ON author_follows(author_id);
CREATE INDEX idx_banks_author_environment ON author_bank_accounts(author_id,environment);
CREATE INDEX idx_allocations_earning ON withdrawal_allocations(earning_id);
CREATE INDEX idx_support_user_time ON support_tickets(user_id,created_at,id);
