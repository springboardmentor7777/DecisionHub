
-- ============================================
-- DecisionHub - Team 4
-- Milestone 2 Integration Migration
-- PostgreSQL / Neon
-- Requires initial schema and V2 migration
-- ============================================

BEGIN;

-- 1. Decision visibility

ALTER TABLE public.decisions
    ADD COLUMN IF NOT EXISTS visibility VARCHAR(20)
    NOT NULL DEFAULT 'PRIVATE'
    CHECK (visibility IN ('PUBLIC', 'PRIVATE'));


-- 2. Community categories

ALTER TABLE public.communities
    ADD COLUMN IF NOT EXISTS category VARCHAR(30)
    NOT NULL DEFAULT 'Technology'
    CHECK (category IN (
    'Career',
    'Education',
    'Technology',
    'Travel',
    'Finance',
    'Lifestyle'
    ));


-- 3. Anonymous voting support

ALTER TABLE public.decisions
    ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN
    NOT NULL DEFAULT FALSE;


-- 4. Create ballots table
-- One ballot per user per decision

CREATE TABLE IF NOT EXISTS public.ballots (
                                              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    decision_id UUID NOT NULL
    REFERENCES public.decisions(id)
    ON DELETE CASCADE,

    user_id UUID NOT NULL
    REFERENCES public.users(id)
    ON DELETE CASCADE,

    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ballots_decision_user_unique
    UNIQUE (decision_id, user_id),

    CONSTRAINT ballots_identity_unique
    UNIQUE (id, decision_id, user_id)
    );


-- 5. Prevent concurrent voting during migration

LOCK TABLE public.ballots, public.votes
IN ACCESS EXCLUSIVE MODE;


-- 6. Add rating and ballot reference

ALTER TABLE public.votes
    ADD COLUMN IF NOT EXISTS rating INTEGER
    CHECK (rating BETWEEN 1 AND 5);

ALTER TABLE public.votes
    ADD COLUMN IF NOT EXISTS ballot_id UUID;


-- 7. Preserve existing votes by creating ballots

INSERT INTO public.ballots (
    decision_id,
    user_id,
    submitted_at
)
SELECT
    decision_id,
    user_id,
    MIN(voted_at)
FROM public.votes
GROUP BY decision_id, user_id
    ON CONFLICT (decision_id, user_id)
DO NOTHING;


-- 8. Link existing votes to their ballots

UPDATE public.votes AS v
SET ballot_id = b.id
    FROM public.ballots AS b
WHERE v.decision_id = b.decision_id
  AND v.user_id = b.user_id
  AND v.ballot_id IS NULL;


-- 9. Ensure every vote has a ballot

ALTER TABLE public.votes
    ALTER COLUMN ballot_id SET NOT NULL;


-- 10. Add ballot identity constraint if missing

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'ballots_identity_unique'
          AND conrelid = 'public.ballots'::regclass
    ) THEN
ALTER TABLE public.ballots
    ADD CONSTRAINT ballots_identity_unique
        UNIQUE (id, decision_id, user_id);
END IF;
END $$;


-- 11. Ensure ballot, decision and voter match

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'votes_ballot_identity_fk'
          AND conrelid = 'public.votes'::regclass
    ) THEN
ALTER TABLE public.votes
    ADD CONSTRAINT votes_ballot_identity_fk
        FOREIGN KEY (ballot_id, decision_id, user_id)
            REFERENCES public.ballots (
                                       id, decision_id, user_id
                )
            ON DELETE CASCADE;
END IF;
END $$;


-- 12. Prevent duplicate option selections

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'votes_ballot_option_unique'
          AND conrelid = 'public.votes'::regclass
    ) THEN
ALTER TABLE public.votes
    ADD CONSTRAINT votes_ballot_option_unique
        UNIQUE (ballot_id, option_id);
END IF;
END $$;


-- 13. Remove old single-choice restriction
-- Ballots now enforce one submission per user

ALTER TABLE public.votes
DROP CONSTRAINT IF EXISTS votes_decision_id_user_id_key;


-- 14. Indexes for efficient queries

CREATE INDEX IF NOT EXISTS idx_votes_decision
    ON public.votes(decision_id);

CREATE INDEX IF NOT EXISTS idx_votes_decision_user
    ON public.votes(decision_id, user_id);

CREATE INDEX IF NOT EXISTS idx_options_decision
    ON public.options(decision_id);

CREATE INDEX IF NOT EXISTS idx_decisions_creator
    ON public.decisions(created_by);

CREATE INDEX IF NOT EXISTS idx_communities_category
    ON public.communities(category);

CREATE INDEX IF NOT EXISTS idx_comparison_factors_decision
    ON public.comparison_factors(decision_id);


COMMIT;

-- End of Milestone 2 Integration Migration

