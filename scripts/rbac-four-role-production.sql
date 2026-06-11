-- ICOA four-role consolidation.
-- Run against the icoa database after taking the timestamped backup below.

SET @backup_suffix = DATE_FORMAT(NOW(), '%Y%m%d_%H%i%s');

SET @sql = CONCAT('CREATE TABLE sys_role_backup_', @backup_suffix, ' AS SELECT * FROM sys_role');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT('CREATE TABLE sys_user_role_backup_', @backup_suffix, ' AS SELECT * FROM sys_user_role');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = CONCAT('CREATE TABLE sys_role_permission_backup_', @backup_suffix, ' AS SELECT * FROM sys_role_permission');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

START TRANSACTION;

INSERT INTO sys_role(role_code, role_name, role_desc, status, data_scope, sort_no)
VALUES
('system_admin', '系统管理员', '系统根管理员，拥有全部权限', 'enabled', 'ALL', 1),
('super_admin', '业务管理员', '管理全部业务，不包含系统管理', 'enabled', 'ALL', 10),
('operation_manager', '运营主管', '管理全部运营业务', 'enabled', 'ALL', 20),
('sales_consultant', '销售顾问', '仅管理本人名下的客户、商机和工作记录', 'enabled', 'SELF', 30)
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
    WHEN role_code IN ('operator','ops_manager','ops_staff','operations_manager','investment_manager')
      THEN 'operation_manager'
    WHEN role_code IN ('viewer','staff','investment_consultant')
      THEN 'sales_consultant'
  END,
  assigned_by
FROM sys_user_role
WHERE role_code IN (
  'admin','operator','viewer','ops_manager','ops_staff','staff',
  'operations_manager','investment_manager','investment_consultant'
);

UPDATE sys_user
SET role_code = CASE
  WHEN username='admin' OR role_code='admin' THEN 'system_admin'
  WHEN role_code IN ('operator','ops_manager','ops_staff','operations_manager','investment_manager')
    THEN 'operation_manager'
  WHEN role_code IN ('viewer','staff','investment_consultant')
    THEN 'sales_consultant'
  ELSE role_code
END;

INSERT IGNORE INTO sys_user_role(user_id, role_code)
SELECT id, 'system_admin' FROM sys_user WHERE username='admin';

DELETE ur
FROM sys_user_role ur
JOIN sys_user u ON u.id=ur.user_id
WHERE u.username='admin' AND ur.role_code<>'system_admin';

DELETE FROM sys_user_role
WHERE role_code NOT IN ('system_admin','super_admin','operation_manager','sales_consultant');

DELETE FROM sys_role_permission
WHERE role_code NOT IN ('system_admin','super_admin','operation_manager','sales_consultant');

DELETE FROM sys_role_permission
WHERE role_code='super_admin' AND perm_code LIKE 'system:%';

INSERT IGNORE INTO sys_role_permission(role_code, perm_code)
SELECT 'system_admin', perm_code
FROM sys_permission
WHERE status='enabled';

INSERT IGNORE INTO sys_role_permission(role_code, perm_code)
SELECT 'super_admin', perm_code
FROM sys_permission
WHERE status='enabled' AND perm_code NOT LIKE 'system:%';

DELETE FROM sys_role
WHERE role_code NOT IN ('system_admin','super_admin','operation_manager','sales_consultant');

COMMIT;

SELECT role_code, role_name, status, data_scope, sort_no
FROM sys_role
ORDER BY sort_no;

SELECT u.username, u.real_name, GROUP_CONCAT(ur.role_code ORDER BY r.sort_no) AS roles
FROM sys_user u
LEFT JOIN sys_user_role ur ON ur.user_id=u.id
LEFT JOIN sys_role r ON r.role_code=ur.role_code
GROUP BY u.id
ORDER BY u.id;
