CREATE TABLE story_volumes (
 id UUID PRIMARY KEY, story_id UUID NOT NULL REFERENCES stories(id), title VARCHAR(200) NOT NULL,
 position INTEGER NOT NULL CHECK(position>0), version INTEGER NOT NULL DEFAULT 0,
 UNIQUE(story_id,id), UNIQUE(story_id,position)
);
ALTER TABLE chapters ADD COLUMN volume_id UUID;
ALTER TABLE chapters ADD CONSTRAINT chapter_volume_same_story FOREIGN KEY(story_id,volume_id) REFERENCES story_volumes(story_id,id);
ALTER TABLE chapters ADD COLUMN requested_publish_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE chapters ADD COLUMN publication_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE chapter_releases (
 id UUID PRIMARY KEY, chapter_id UUID NOT NULL REFERENCES chapters(id), revision_id UUID NOT NULL,
 title VARCHAR(200) NOT NULL, publish_at TIMESTAMP WITH TIME ZONE NOT NULL,
 approved_by UUID NOT NULL REFERENCES app_users(id), status VARCHAR(12) NOT NULL CHECK(status IN ('PENDING','PUBLISHED','CANCELLED')),
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TIMESTAMP WITH TIME ZONE,
 FOREIGN KEY(chapter_id,revision_id) REFERENCES chapter_revisions(chapter_id,id), UNIQUE(revision_id)
);
CREATE INDEX chapter_releases_due ON chapter_releases(status,publish_at,id);
