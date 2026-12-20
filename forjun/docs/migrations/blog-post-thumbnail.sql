BEGIN;
ALTER TABLE blog_post ADD COLUMN IF NOT EXISTS thumbnail_url varchar(1000);
COMMIT;
