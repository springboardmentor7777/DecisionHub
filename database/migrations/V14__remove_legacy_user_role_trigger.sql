-- Remove the legacy trigger that expects a separate roles table.
-- Current application roles are stored directly in users.role.
DROP TRIGGER IF EXISTS trg_assign_user_role ON users;
DROP FUNCTION IF EXISTS assign_default_user_role();