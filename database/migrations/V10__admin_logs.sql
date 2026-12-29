-- Admin Logs page: severity and module for each audit log entry.
-- Requires V9. Keeps existing entries and is safe to run more than once.

BEGIN;

ALTER TABLE public.audit_logs
    ADD COLUMN IF NOT EXISTS severity VARCHAR(10) NOT NULL DEFAULT 'INFO';

ALTER TABLE public.audit_logs
    ADD COLUMN IF NOT EXISTS module VARCHAR(100);

-- Requests such as a failed sign-in have no known user.
ALTER TABLE public.audit_logs
    ALTER COLUMN user_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
    ON public.audit_logs(created_at DESC);

COMMIT;
