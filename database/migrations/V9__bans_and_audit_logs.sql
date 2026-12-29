-- User bans and audit logs, used by the moderation and audit APIs.
-- Adds only what is missing; safe to run more than once.

BEGIN;

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    action VARCHAR(255) NOT NULL,
    details TEXT NOT NULL,
    ip_address VARCHAR(255),
    created_at TIMESTAMP
);

COMMIT;
