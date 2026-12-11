-- Read-only checks, usable in pgAdmin or psql.
SELECT current_database(),current_user,version();
SHOW server_encoding;
SHOW timezone;
SELECT count(*) AS business_tables FROM information_schema.tables
 WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name<>'flyway_schema_history';
SELECT version,description,success FROM flyway_schema_history ORDER BY installed_rank;
SELECT count(*) AS foreign_keys FROM pg_constraint WHERE contype='f' AND connamespace='public'::regnamespace;
SELECT table_name,column_name,data_type,character_maximum_length,is_nullable
 FROM information_schema.columns WHERE table_schema='public'
 AND table_name IN ('chapters','chapter_revisions','review_rounds') ORDER BY table_name,ordinal_position;
SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size;
-- Demonstrate UTF8 text sizing without inserting a story.
SELECT length(repeat('Trăng sáng trên Wain Story. ',10000)) AS characters,
 octet_length(repeat('Trăng sáng trên Wain Story. ',10000)) AS utf8_bytes;
