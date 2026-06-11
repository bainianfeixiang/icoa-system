-- Step 1: migrate user role assignments to the six-role model.
-- This script is intentionally non-destructive for sys_role definitions:
-- legacy role rows remain for rollback/inspection, but users are moved off them.

INSERT INTO sys_role(role_code, role_name, role_desc, status, data_scope, sort_no)
VALUES
('system_admin','系统管理员','系统根管理员，拥有全部权限','enabled','ALL',1),
('super_admin','超级管理员','拥有全部业务功能权限','enabled','ALL',10),
('operation_manager','运营主管','管理全部运营业务','enabled','ALL',20),
('sales_consultant','销售顾问','查看和新增本人名下销售业务','enabled','SELF',30),
('investment_manager','招商主管','管理全部招商业务','enabled','ALL',40),
('investment_consultant','招商顾问','查看和新增本人名下招商业务','enabled','SELF',50)
ON DUPLICATE KEY UPDATE
  role_name=VALUES(role_name),
  role_desc=VALUES(role_desc),
  status='enabled',
  data_scope=VALUES(data_scope),
  sort_no=VALUES(sort_no);

INSERT IGNORE INTO sys_user_role(user_id, role_code, assigned_by)
SELECT user_id,
  CASE
    WHEN role_code='admin' THEN 'system_admin'
    WHEN role_code IN ('operator','ops_manager','ops_staff','operations_manager') THEN 'operation_manager'
    WHEN role_code IN ('viewer','staff') THEN 'sales_consultant'
    ELSE role_code
  END,
  assigned_by
FROM sys_user_role
WHERE role_code IN ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff');

INSERT IGNORE INTO sys_user_role(user_id, role_code)
SELECT id, 'system_admin'
FROM sys_user
WHERE username='admin';

UPDATE sys_user
SET role_code = CASE
  WHEN username='admin' THEN 'system_admin'
  WHEN role_code='admin' THEN 'system_admin'
  WHEN role_code IN ('operator','ops_manager','ops_staff','operations_manager') THEN 'operation_manager'
  WHEN role_code IN ('viewer','staff') THEN 'sales_consultant'
  ELSE role_code
END
WHERE username='admin'
   OR role_code IN ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff');

DELETE FROM sys_user_role
WHERE role_code IN ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff');
