-- ============================================
-- DecisionHub - Team 4
-- Milestone 3 Schema Migration
-- PostgreSQL / Neon
-- Requires V2 and V3 migrations
-- ============================================

BEGIN;

-- 1. Threaded discussions support

ALTER TABLE public.comments
    ADD COLUMN IF NOT EXISTS parent_comment_id UUID;


-- 2. Unique comment and decision relationship

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'comments_id_decision_unique'
          AND conrelid = 'public.comments'::regclass
    ) THEN
        ALTER TABLE public.comments
            ADD CONSTRAINT comments_id_decision_unique
            UNIQUE (id, decision_id);
    END IF;
END $$;


-- 3. Parent comment foreign key
-- Prevent replies to comments in another decision

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'comments_parent_decision_fk'
          AND conrelid = 'public.comments'::regclass
    ) THEN
        ALTER TABLE public.comments
            ADD CONSTRAINT comments_parent_decision_fk
            FOREIGN KEY (parent_comment_id, decision_id)
            REFERENCES public.comments(id, decision_id)
            ON DELETE CASCADE;
    END IF;
END $$;


-- 4. Prevent self-referencing comments

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'comments_no_self_reply'
          AND conrelid = 'public.comments'::regclass
    ) THEN
        ALTER TABLE public.comments
            ADD CONSTRAINT comments_no_self_reply
            CHECK (parent_comment_id <> id);
    END IF;
END $$;


-- 5. Discussion performance indexes

CREATE INDEX IF NOT EXISTS idx_comments_parent
    ON public.comments(parent_comment_id);

CREATE INDEX IF NOT EXISTS idx_comments_decision_created
    ON public.comments(decision_id, created_at);
-- 6. Notification integration

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS type VARCHAR(30)
    NOT NULL DEFAULT 'GENERAL';

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS channel VARCHAR(20)
    NOT NULL DEFAULT 'IN_APP'
    CHECK (channel IN ('IN_APP', 'EMAIL', 'PUSH'));

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(20)
    NOT NULL DEFAULT 'PENDING'
    CHECK (delivery_status IN ('PENDING', 'SENT', 'FAILED'));

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS related_entity_id UUID;

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

ALTER TABLE public.notifications
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;


-- 7. Notification performance indexes

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
    ON public.notifications(user_id, is_read);

CREATE INDEX IF NOT EXISTS idx_notifications_created
    ON public.notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_delivery
    ON public.notifications(channel, delivery_status);
-- 8. Moderation and report resolution

ALTER TABLE public.reports
    ADD COLUMN IF NOT EXISTS resolved_by UUID
    REFERENCES public.users(id)
    ON DELETE SET NULL;

ALTER TABLE public.reports
    ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

ALTER TABLE public.reports
    ADD COLUMN IF NOT EXISTS resolution_notes TEXT;


-- 9. Moderation performance indexes

CREATE INDEX IF NOT EXISTS idx_reports_target
    ON public.reports(target_type, target_id);

CREATE INDEX IF NOT EXISTS idx_reports_reporter
    ON public.reports(reporter_id);

CREATE INDEX IF NOT EXISTS idx_reports_resolved_by
    ON public.reports(resolved_by);

COMMIT;

-- End of Milestone 3 Schema Migration