-- Add category support to communities and persist community memberships.
-- Existing communities receive the default category "General".

ALTER TABLE communities
    ADD COLUMN IF NOT EXISTS category VARCHAR(50) NOT NULL DEFAULT 'General';

CREATE TABLE IF NOT EXISTS community_members (
    community_id BIGINT NOT NULL,
    user_id      BIGINT NOT NULL,
    CONSTRAINT pk_community_members
        PRIMARY KEY (community_id, user_id),
    CONSTRAINT fk_community_members_community
        FOREIGN KEY (community_id)
        REFERENCES communities (community_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_community_members_user
        FOREIGN KEY (user_id)
        REFERENCES users (user_id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_community_members_user
    ON community_members (user_id);
