
-- V9: Restore automatic role_id assignment for users

CREATE OR REPLACE FUNCTION assign_default_user_role()
RETURNS TRIGGER AS $$
DECLARE
    resolved_role_id BIGINT;
BEGIN
    SELECT id INTO resolved_role_id
    FROM roles
    WHERE role_name = UPPER(TRIM(NEW.role));

    IF resolved_role_id IS NULL THEN
        RAISE EXCEPTION 'Invalid user role: %', NEW.role;
    END IF;

    NEW.role_id := resolved_role_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_assign_user_role ON users;

CREATE TRIGGER trg_assign_user_role
BEFORE INSERT OR UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION assign_default_user_role();
