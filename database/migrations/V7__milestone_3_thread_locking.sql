-- Milestone 3: Thread locking support

BEGIN;

ALTER TABLE public.decisions
ADD COLUMN IF NOT EXISTS locked BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
