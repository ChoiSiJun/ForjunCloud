BEGIN;
CREATE TABLE IF NOT EXISTS blog_site_settings (
    author_id bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    draft_config jsonb NOT NULL CHECK (jsonb_typeof(draft_config) = 'object'),
    published_config jsonb CHECK (jsonb_typeof(published_config) = 'object')
);
COMMIT;
