CREATE TABLE story_embeddings (
 story_id UUID NOT NULL REFERENCES stories(id),
 model VARCHAR(120) NOT NULL,
 content_hash VARCHAR(64) NOT NULL,
 vector_json TEXT NOT NULL,
 updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(story_id,model)
);
CREATE TABLE search_embeddings (
 query_hash VARCHAR(64) NOT NULL,
 model VARCHAR(120) NOT NULL,
 vector_json TEXT NOT NULL,
 created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(query_hash,model)
);
