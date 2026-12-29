-- Community descriptions: restore the TEXT type from postgresql_schema.sql.
-- Some databases have VARCHAR(255), but the API accepts 500 characters.
-- Widening keeps all existing data and is safe to run more than once.

BEGIN;

ALTER TABLE public.communities
    ALTER COLUMN description TYPE TEXT;

COMMIT;
