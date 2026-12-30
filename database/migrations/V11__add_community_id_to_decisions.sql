ALTER TABLE decisions
    ADD COLUMN IF NOT EXISTS community_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_decisions_community'
          AND conrelid = 'decisions'::regclass
    ) THEN
        ALTER TABLE decisions
            ADD CONSTRAINT fk_decisions_community
            FOREIGN KEY (community_id)
            REFERENCES communities(id)
            ON DELETE SET NULL;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_decisions_community
    ON decisions(community_id);
