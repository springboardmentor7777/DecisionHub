-- V5: Dedicated discussions table
CREATE TABLE IF NOT EXISTS discussions (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    title       VARCHAR(120) NOT NULL,
    body        TEXT NOT NULL,
    category    VARCHAR(50) NOT NULL,
    tags        TEXT,
    replies     INTEGER DEFAULT 0,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_discussions_user     ON discussions(user_id);
CREATE INDEX IF NOT EXISTS idx_discussions_category ON discussions(category);
