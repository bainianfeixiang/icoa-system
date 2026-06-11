-- Step 2: deactivate legacy roles after user assignments have been migrated.
-- This keeps legacy sys_role rows for audit/rollback, but removes their grants.

DELETE FROM sys_role_permission
WHERE role_code IN ('admin','operator','viewer','ops_manager','ops_staff','staff','operations_manager');

UPDATE sys_role
SET status='disabled'
WHERE role_code IN ('admin','operator','viewer','ops_manager','ops_staff','staff','operations_manager');
