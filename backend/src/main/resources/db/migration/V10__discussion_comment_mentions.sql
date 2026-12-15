-- V10: Persistent user mentions (@ expert tagging) on discussion comments.
-- Strictly additive; preserves all existing discussions, comments, users, and notifications data.

CREATE TABLE IF NOT EXISTS discussion_comment_mentions (
    mention_id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    comment_id        BIGINT NOT NULL REFERENCES discussion_comments(comment_id) ON DELETE CASCADE,
    mentioned_user_id BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_discussion_comment_mentions_comment_user UNIQUE (comment_id, mentioned_user_id)
);

CREATE INDEX IF NOT EXISTS idx_disc_comment_mentions_comment
    ON discussion_comment_mentions (comment_id);

CREATE INDEX IF NOT EXISTS idx_disc_comment_mentions_user
    ON discussion_comment_mentions (mentioned_user_id);
