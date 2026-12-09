CREATE TABLE story_ratings (
 user_id UUID NOT NULL REFERENCES app_users(id), story_id UUID NOT NULL REFERENCES stories(id),
 stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,story_id)
);
