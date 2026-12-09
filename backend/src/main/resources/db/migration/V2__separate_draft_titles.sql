ALTER TABLE chapters ADD COLUMN draft_title VARCHAR(200);
UPDATE chapters SET draft_title=title;
CREATE INDEX idx_stories_published_updated ON stories(status,updated_at,id);
