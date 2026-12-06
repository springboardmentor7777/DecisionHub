-- ============================================
-- DecisionHub - Team 4
-- Milestone 3 Analytics Integration
-- PostgreSQL / Neon
-- Requires V4 migration
-- ============================================

BEGIN;

-- 1. Decision participation analytics

CREATE OR REPLACE VIEW public.decision_analytics AS
SELECT
    d.id AS decision_id,
    d.title,
    d.poll_type,
    d.status,
    d.visibility,
    d.is_anonymous,

    (SELECT COUNT(*)
     FROM public.ballots b
     WHERE b.decision_id = d.id) AS total_participants,

    (SELECT COUNT(*)
     FROM public.votes v
     WHERE v.decision_id = d.id) AS total_votes,

    (SELECT COUNT(*)
     FROM public.comments c
     WHERE c.decision_id = d.id) AS total_comments,

    (SELECT COUNT(*)
     FROM public.options o
     WHERE o.decision_id = d.id) AS total_options

FROM public.decisions d;


-- 2. Option-wise voting analytics

CREATE OR REPLACE VIEW public.option_analytics AS
SELECT
    o.id AS option_id,
    o.decision_id,
    o.option_text,
    COUNT(v.id) AS vote_count,
    ROUND(AVG(v.rating), 2) AS average_rating
FROM public.options o
LEFT JOIN public.votes v
    ON o.id = v.option_id
    AND o.decision_id = v.decision_id
GROUP BY
    o.id,
    o.decision_id,
    o.option_text;


-- 3. Analytics performance indexes

CREATE INDEX IF NOT EXISTS idx_votes_option
    ON public.votes(option_id);

CREATE INDEX IF NOT EXISTS idx_ballots_decision
    ON public.ballots(decision_id);

CREATE INDEX IF NOT EXISTS idx_decisions_status
    ON public.decisions(status);


COMMIT;

-- End of Milestone 3 Analytics Integration