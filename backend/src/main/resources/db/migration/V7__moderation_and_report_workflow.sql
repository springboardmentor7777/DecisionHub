-- V7: Content moderation flags, discussion community scoping, and report review metadata.
-- Strictly additive; preserves all existing records.

ALTER TABLE decisions
    ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE comments
    ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE discussions
    ADD COLUMN IF NOT EXISTS community_id BIGINT REFERENCES communities(community_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS is_hidden    BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_discussions_community
    ON discussions (community_id);

ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS community_id    BIGINT REFERENCES communities(community_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_by     BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at     TIMESTAMP,
    ADD COLUMN IF NOT EXISTS resolution_note TEXT;

CREATE INDEX IF NOT EXISTS idx_reports_status_community
    ON reports (status, community_id);
