-- ==========================================
-- FLYWAY MIGRATION — V3
--
-- Purpose:
--   1. Add ANONYMOUS to decisions.visibility allowed values.
--   2. Create comparison_sessions table (top-level comparison metadata).
--   3. Create comparison_items table (options being compared, with pros/cons).
--   4. Create comparison_criteria table (factors + weights per session).
--   5. Create comparison_scores table (per-item per-criterion ratings).
--
-- Safety:
--   All statements use IF NOT EXISTS where possible.
--   The visibility constraint alteration is wrapped in a safe DO block.
--   Does NOT drop, truncate, alter, or recreate existing tables or data.
-- ==========================================

-- ==========================================
-- 1. ADD ANONYMOUS VISIBILITY
-- ==========================================
-- The decisions table has a CHECK constraint on visibility.
-- We safely drop and recreate it to add ANONYMOUS.
-- This is safe because no existing row has visibility='ANONYMOUS' yet.

DO $$
BEGIN
    -- Drop the old check constraint if it exists
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'decisions_visibility_check'
          AND conrelid = 'decisions'::regclass
    ) THEN
        ALTER TABLE decisions DROP CONSTRAINT decisions_visibility_check;
    END IF;

    -- Add updated constraint with ANONYMOUS
    ALTER TABLE decisions
        ADD CONSTRAINT decisions_visibility_check
        CHECK (visibility IN ('PUBLIC', 'PRIVATE', 'ANONYMOUS'));
END;
$$;


-- ==========================================
-- 2. COMPARISON_SESSIONS
--    One row per comparison (like a "decision" for the compare module).
-- ==========================================
CREATE TABLE IF NOT EXISTS comparison_sessions (
    session_id  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_by  BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    description TEXT,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_comp_sessions_user ON comparison_sessions(created_by);


-- ==========================================
-- 3. COMPARISON_ITEMS
--    Each option being compared within a session.
-- ==========================================
CREATE TABLE IF NOT EXISTS comparison_items (
    item_id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id BIGINT NOT NULL
                   REFERENCES comparison_sessions(session_id) ON DELETE CASCADE,
    item_name  VARCHAR(255) NOT NULL,
    pros       TEXT,
    cons       TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_comp_items_session ON comparison_items(session_id);


-- ==========================================
-- 4. COMPARISON_CRITERIA
--    Factors used for scoring (e.g. Cost, Benefits, Risk, Time, Convenience).
--    is_predefined = TRUE for the 5 standard factors; FALSE for custom.
-- ==========================================
CREATE TABLE IF NOT EXISTS comparison_criteria (
    criterion_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id     BIGINT NOT NULL
                       REFERENCES comparison_sessions(session_id) ON DELETE CASCADE,
    criterion_name VARCHAR(100) NOT NULL,
    weight         INTEGER NOT NULL DEFAULT 1
                       CHECK (weight >= 1 AND weight <= 5),
    is_predefined  BOOLEAN DEFAULT FALSE,
    sort_order     INTEGER DEFAULT 0,
    UNIQUE (session_id, criterion_name)
);

CREATE INDEX IF NOT EXISTS idx_comp_criteria_session ON comparison_criteria(session_id);


-- ==========================================
-- 5. COMPARISON_SCORES
--    Star rating (1-5) for each item × criterion pair.
-- ==========================================
CREATE TABLE IF NOT EXISTS comparison_scores (
    score_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    session_id   BIGINT NOT NULL
                     REFERENCES comparison_sessions(session_id) ON DELETE CASCADE,
    item_id      BIGINT NOT NULL
                     REFERENCES comparison_items(item_id)   ON DELETE CASCADE,
    criterion_id BIGINT NOT NULL
                     REFERENCES comparison_criteria(criterion_id) ON DELETE CASCADE,
    score        INTEGER NOT NULL DEFAULT 0
                     CHECK (score >= 0 AND score <= 5),
    updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (item_id, criterion_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_scores_session  ON comparison_scores(session_id);
CREATE INDEX IF NOT EXISTS idx_comp_scores_item      ON comparison_scores(item_id);

-- ==========================================
-- END OF MIGRATION V3
-- ==========================================
