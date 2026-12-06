-- V8: Discussion lifecycle, suggestions, expert advice, highlighting, locking, and threaded discussion comments.
-- Strictly additive; preserves all existing discussions and comments data.

ALTER TABLE discussions
    ADD COLUMN IF NOT EXISTS discussion_type  VARCHAR(30) NOT NULL DEFAULT 'DISCUSSION',
    ADD COLUMN IF NOT EXISTS is_locked        BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS locked_by        BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS locked_at        TIMESTAMP,
    ADD COLUMN IF NOT EXISTS is_highlighted   BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS highlighted_by   BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS is_expert_advice BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS updated_at       TIMESTAMP;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_discussions_type'
          AND conrelid = 'discussions'::regclass
    ) THEN
        ALTER TABLE discussions
            ADD CONSTRAINT chk_discussions_type
            CHECK (discussion_type IN ('DISCUSSION', 'SUGGESTION', 'ADVICE'));
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_discussions_type
    ON discussions (discussion_type);

CREATE INDEX IF NOT EXISTS idx_discussions_locked
    ON discussions (is_locked);

CREATE TABLE IF NOT EXISTS discussion_comments (
    comment_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    discussion_id     BIGINT NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
    user_id           BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    parent_comment_id BIGINT REFERENCES discussion_comments(comment_id) ON DELETE CASCADE,
    comment_text      TEXT NOT NULL,
    is_suggestion     BOOLEAN NOT NULL DEFAULT FALSE,
    is_expert_advice  BOOLEAN NOT NULL DEFAULT FALSE,
    is_highlighted    BOOLEAN NOT NULL DEFAULT FALSE,
    highlighted_by    BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    is_hidden         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_disc_comments_discussion
    ON discussion_comments (discussion_id);

CREATE INDEX IF NOT EXISTS idx_disc_comments_parent
    ON discussion_comments (parent_comment_id);
