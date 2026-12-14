-- Milestone 3: Comment type schema compatibility

BEGIN;

ALTER TABLE public.comments
ADD COLUMN IF NOT EXISTS comment_type VARCHAR(255)
DEFAULT 'STANDARD';

COMMIT;
