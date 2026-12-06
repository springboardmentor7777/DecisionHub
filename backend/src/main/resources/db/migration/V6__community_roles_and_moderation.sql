-- V6: Community moderation roles, membership lifecycle, and approval workflow.
-- Preserves all existing communities and community_members records.

ALTER TABLE communities
    ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE community_members
    ADD COLUMN IF NOT EXISTS role        VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
    ADD COLUMN IF NOT EXISTS status      VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    ADD COLUMN IF NOT EXISTS joined_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS reviewed_by BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_community_members_role'
          AND conrelid = 'community_members'::regclass
    ) THEN
        ALTER TABLE community_members
            ADD CONSTRAINT chk_community_members_role
            CHECK (role IN ('MEMBER', 'MODERATOR'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_community_members_status'
          AND conrelid = 'community_members'::regclass
    ) THEN
        ALTER TABLE community_members
            ADD CONSTRAINT chk_community_members_status
            CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'REMOVED'));
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_community_members_role_status
    ON community_members (community_id, role, status);

-- Backfill existing community creators as approved MODERATOR members.
INSERT INTO community_members (community_id, user_id, role, status, joined_at, reviewed_by, reviewed_at)
SELECT c.community_id,
       c.created_by,
       'MODERATOR',
       'APPROVED',
       COALESCE(c.created_at, CURRENT_TIMESTAMP),
       c.created_by,
       COALESCE(c.created_at, CURRENT_TIMESTAMP)
FROM communities c
WHERE c.created_by IS NOT NULL
ON CONFLICT (community_id, user_id)
DO UPDATE SET
    role   = 'MODERATOR',
    status = 'APPROVED';
