CREATE DATABASE IF NOT EXISTS icoa DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE icoa;

CREATE TABLE IF NOT EXISTS sys_user (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(64) NOT NULL UNIQUE,
  password VARCHAR(128) NOT NULL,
  real_name VARCHAR(64) NOT NULL,
  department_name VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(32) DEFAULT NULL,
  email VARCHAR(100) DEFAULT NULL,
  role_code VARCHAR(32) NOT NULL DEFAULT 'sales_consultant',
  status VARCHAR(16) NOT NULL DEFAULT 'enabled',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sys_role (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  role_code VARCHAR(64) NOT NULL UNIQUE,
  role_name VARCHAR(100) NOT NULL,
  role_desc VARCHAR(500) DEFAULT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'enabled',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sys_permission (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  perm_code VARCHAR(100) NOT NULL UNIQUE,
  perm_name VARCHAR(100) NOT NULL,
  perm_type VARCHAR(32) NOT NULL DEFAULT 'menu',
  parent_code VARCHAR(100) DEFAULT NULL,
  path_pattern VARCHAR(200) DEFAULT NULL,
  sort_no INT DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'enabled',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sys_role_permission (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  role_code VARCHAR(64) NOT NULL,
  perm_code VARCHAR(100) NOT NULL,
  UNIQUE KEY uk_role_perm (role_code, perm_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sys_login_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT DEFAULT NULL,
  username VARCHAR(64) DEFAULT NULL,
  real_name VARCHAR(64) DEFAULT NULL,
  role_code VARCHAR(64) DEFAULT NULL,
  login_ip VARCHAR(64) NOT NULL,
  login_location VARCHAR(200) DEFAULT NULL,
  login_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  login_status VARCHAR(16) NOT NULL,
  fail_reason VARCHAR(200) DEFAULT NULL,
  device_type VARCHAR(32) DEFAULT NULL,
  browser VARCHAR(100) DEFAULT NULL,
  user_agent VARCHAR(500) DEFAULT NULL,
  INDEX idx_login_time (login_time),
  INDEX idx_login_user (username),
  INDEX idx_login_ip (login_ip),
  INDEX idx_login_status (login_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_project (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_no VARCHAR(64) NOT NULL UNIQUE,
  excel_seq VARCHAR(64) DEFAULT NULL,
  project_name VARCHAR(200) NOT NULL,
  project_type VARCHAR(32) NOT NULL,
  customer_name VARCHAR(200) DEFAULT NULL,
  business_time DATE DEFAULT NULL,
  order_time DATE DEFAULT NULL,
  contract_order_no VARCHAR(100) DEFAULT NULL,
  contract_order_name VARCHAR(200) DEFAULT NULL,
  contract_order_amount DECIMAL(12,2) DEFAULT 0,
  contract_order_date DATE DEFAULT NULL,
  project_amount DECIMAL(12,2) DEFAULT 0,
  purchase_unit VARCHAR(200) DEFAULT NULL,
  purchase_amount DECIMAL(12,2) DEFAULT 0,
  net_sales_amount DECIMAL(12,2) DEFAULT 0,
  payment_time DATE DEFAULT NULL,
  payment_amount DECIMAL(12,2) DEFAULT 0,
  unpaid_amount DECIMAL(12,2) DEFAULT 0,
  company_name VARCHAR(200) DEFAULT NULL,
  department_name VARCHAR(100) DEFAULT NULL,
  owner_id BIGINT DEFAULT NULL,
  owner_name VARCHAR(64) DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT '进行中',
  current_stage VARCHAR(64) DEFAULT NULL,
  priority VARCHAR(16) NOT NULL DEFAULT '中',
  start_date DATE DEFAULT NULL,
  planned_finish_date DATE DEFAULT NULL,
  actual_finish_date DATE DEFAULT NULL,
  latest_progress VARCHAR(1000) DEFAULT NULL,
  risk_note VARCHAR(1000) DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  source_sheet VARCHAR(64) DEFAULT NULL,
  external_status VARCHAR(100) DEFAULT NULL,
  created_by BIGINT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_project_type (project_type),
  INDEX idx_project_status (status),
  INDEX idx_project_contract_order (contract_order_no),
  INDEX idx_project_owner (owner_id),
  INDEX idx_project_plan_date (planned_finish_date),
  INDEX idx_project_source_sheet (source_sheet)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_supplier (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  supplier_name VARCHAR(200) NOT NULL,
  contact_name VARCHAR(100) DEFAULT NULL,
  contact_phone VARCHAR(64) DEFAULT NULL,
  supplier_type VARCHAR(32) DEFAULT '综合供应商',
  status VARCHAR(16) NOT NULL DEFAULT '合作中',
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_supplier_status (status),
  INDEX idx_supplier_name (supplier_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_product_service (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  item_name VARCHAR(200) NOT NULL,
  item_type VARCHAR(16) NOT NULL DEFAULT '服务',
  supplier_id BIGINT DEFAULT NULL,
  supplier_name VARCHAR(200) DEFAULT NULL,
  spec_content VARCHAR(500) DEFAULT NULL,
  unit VARCHAR(32) DEFAULT NULL,
  reference_price DECIMAL(12,2) DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT '启用',
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_product_service_supplier (supplier_id),
  INDEX idx_product_service_status (status),
  INDEX idx_product_service_name (item_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_opportunity (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL UNIQUE,
  customer VARCHAR(200) NOT NULL,
  contact VARCHAR(100) DEFAULT NULL,
  phone VARCHAR(100) DEFAULT NULL,
  type VARCHAR(64) DEFAULT NULL,
  title VARCHAR(200) NOT NULL,
  source VARCHAR(100) DEFAULT NULL,
  stage VARCHAR(64) DEFAULT NULL,
  amount DECIMAL(12,2) DEFAULT 0,
  probability INT DEFAULT 0,
  owner_name VARCHAR(100) DEFAULT NULL,
  next_action VARCHAR(1000) DEFAULT NULL,
  next_date DATE DEFAULT NULL,
  last_follow TEXT DEFAULT NULL,
  business_date DATE DEFAULT NULL,
  archived TINYINT NOT NULL DEFAULT 0,
  crm_customer_id BIGINT DEFAULT NULL,
  source_customer_pool VARCHAR(32) DEFAULT NULL,
  origin_customer_snapshot_json TEXT DEFAULT NULL,
  converted_project_id BIGINT DEFAULT NULL,
  converted_contract_id BIGINT DEFAULT NULL,
  attachments_json TEXT DEFAULT NULL,
  created_by BIGINT DEFAULT NULL,
  created_by_name VARCHAR(100) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_opportunity_code (code),
  INDEX idx_opportunity_customer (customer),
  INDEX idx_opportunity_stage (stage),
  INDEX idx_opportunity_owner (owner_name),
  INDEX idx_opportunity_next_date (next_date),
  INDEX idx_opportunity_archived (archived),
  INDEX idx_opportunity_customer_ref (crm_customer_id),
  INDEX idx_opportunity_project_ref (converted_project_id),
  INDEX idx_opportunity_contract_ref (converted_contract_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_opportunity_follow_record (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  opportunity_id BIGINT NOT NULL,
  record_type VARCHAR(32) NOT NULL,
  follow_date DATE DEFAULT NULL,
  content TEXT NOT NULL,
  sort_no INT DEFAULT 0,
  created_by BIGINT DEFAULT NULL,
  created_by_name VARCHAR(100) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  deleted_by BIGINT DEFAULT NULL,
  deleted_by_name VARCHAR(100) DEFAULT NULL,
  deleted_at DATETIME DEFAULT NULL,
  INDEX idx_opp_follow_opportunity (opportunity_id),
  INDEX idx_opp_follow_type (record_type),
  INDEX idx_opp_follow_date (follow_date),
  INDEX idx_opp_follow_deleted (deleted)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_announcement (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  publish_scope VARCHAR(200) DEFAULT NULL,
  publisher VARCHAR(100) DEFAULT NULL,
  publish_date DATE DEFAULT NULL,
  expire_date DATE DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT '草稿',
  pinned TINYINT NOT NULL DEFAULT 0,
  summary TEXT DEFAULT NULL,
  created_by BIGINT DEFAULT NULL,
  created_by_name VARCHAR(100) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_announcement_status (status),
  INDEX idx_announcement_pinned (pinned),
  INDEX idx_announcement_publish_date (publish_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_user_notification (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  receiver_id BIGINT NOT NULL,
  receiver_name VARCHAR(100) DEFAULT NULL,
  sender_id BIGINT DEFAULT NULL,
  sender_name VARCHAR(100) DEFAULT NULL,
  notify_type VARCHAR(64) NOT NULL,
  send_mode VARCHAR(32) NOT NULL DEFAULT 'manual',
  title VARCHAR(200) NOT NULL,
  content TEXT DEFAULT NULL,
  biz_date DATE DEFAULT NULL,
  period_label VARCHAR(120) DEFAULT NULL,
  work_day VARCHAR(20) DEFAULT NULL,
  target_url VARCHAR(255) DEFAULT NULL,
  reminder_key VARCHAR(160) DEFAULT NULL,
  read_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  UNIQUE KEY uk_notification_reminder_key (reminder_key),
  INDEX idx_notification_receiver (receiver_id, deleted, read_at),
  INDEX idx_notification_type_date (notify_type, biz_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_global_popup (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  level VARCHAR(32) NOT NULL DEFAULT '普通',
  receive_scope VARCHAR(200) NOT NULL DEFAULT '全员',
  target_type VARCHAR(32) NOT NULL DEFAULT 'all',
  target_role_codes VARCHAR(1000) DEFAULT NULL,
  target_department_names VARCHAR(1000) DEFAULT NULL,
  target_user_ids VARCHAR(1000) DEFAULT NULL,
  repeat_mode VARCHAR(32) NOT NULL DEFAULT 'once',
  content_format VARCHAR(32) NOT NULL DEFAULT 'text',
  status VARCHAR(32) NOT NULL DEFAULT '草稿',
  effective_at DATETIME DEFAULT NULL,
  expire_at DATETIME DEFAULT NULL,
  require_confirm TINYINT NOT NULL DEFAULT 1,
  target_url VARCHAR(255) DEFAULT NULL,
  attachment_name VARCHAR(255) DEFAULT NULL,
  attachment_url VARCHAR(500) DEFAULT NULL,
  attachment_type VARCHAR(64) DEFAULT NULL,
  published_at DATETIME DEFAULT NULL,
  stopped_at DATETIME DEFAULT NULL,
  created_by BIGINT DEFAULT NULL,
  created_by_name VARCHAR(100) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_global_popup_status (status, deleted),
  INDEX idx_global_popup_effective (effective_at, expire_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_file (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT DEFAULT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_type VARCHAR(64) DEFAULT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  file_size BIGINT DEFAULT 0,
  version_no VARCHAR(32) DEFAULT '1.0',
  uploader_id BIGINT DEFAULT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  remark VARCHAR(1000) DEFAULT NULL,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_file_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_cost (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT NOT NULL,
  cost_type VARCHAR(32) NOT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  payable_date DATE DEFAULT NULL,
  paid_date DATE DEFAULT NULL,
  payment_status VARCHAR(32) NOT NULL DEFAULT '未付款',
  invoice_status VARCHAR(32) NOT NULL DEFAULT '未开票',
  voucher_file_id BIGINT DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_cost_project (project_id),
  INDEX idx_cost_type (cost_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_project_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT NOT NULL,
  action VARCHAR(100) NOT NULL,
  content VARCHAR(1000) DEFAULT NULL,
  operator_id BIGINT DEFAULT NULL,
  operator_name VARCHAR(64) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_log_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_certification (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  cert_no VARCHAR(64) NOT NULL UNIQUE,
  certified_company VARCHAR(200) NOT NULL,
  certification_body VARCHAR(200) DEFAULT NULL,
  certification_subject VARCHAR(200) DEFAULT NULL,
  certification_standard VARCHAR(200) DEFAULT NULL,
  customer_contact VARCHAR(100) DEFAULT NULL,
  customer_phone VARCHAR(100) DEFAULT NULL,
  certificate_no VARCHAR(100) DEFAULT NULL,
  cert_price DECIMAL(12,2) DEFAULT 0,
  purchase_price DECIMAL(12,2) DEFAULT 0,
  net_sales_amount DECIMAL(12,2) DEFAULT 0,
  initial_audit_date DATE DEFAULT NULL,
  issue_date DATE DEFAULT NULL,
  expiry_date DATE DEFAULT NULL,
  annual_review_plan VARCHAR(1000) DEFAULT NULL,
  next_review_date DATE DEFAULT NULL,
  annual_source_seq VARCHAR(64) DEFAULT NULL,
  review_action VARCHAR(100) DEFAULT NULL,
  certification_content TEXT DEFAULT NULL,
  review_status VARCHAR(32) DEFAULT NULL,
  review_year INT DEFAULT NULL,
  source_sheet VARCHAR(100) DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT '审核安排中',
  owner_name VARCHAR(64) DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_cert_company (certified_company),
  INDEX idx_cert_status (status),
  INDEX idx_cert_next_review (next_review_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_operator_patent (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  patent_no VARCHAR(64) NOT NULL UNIQUE,
  operator_customer VARCHAR(200) DEFAULT NULL,
  belong_company VARCHAR(200) DEFAULT NULL,
  patent_name VARCHAR(200) NOT NULL,
  patent_type VARCHAR(64) DEFAULT NULL,
  technical_direction VARCHAR(200) DEFAULT NULL,
  technical_contact VARCHAR(100) DEFAULT NULL,
  inventors VARCHAR(500) DEFAULT NULL,
  disclosure_status VARCHAR(32) DEFAULT '未提供',
  search_report_status VARCHAR(32) DEFAULT '未检索',
  quote_amount DECIMAL(12,2) DEFAULT 0,
  purchase_cost DECIMAL(12,2) DEFAULT 0,
  net_sales_amount DECIMAL(12,2) DEFAULT 0,
  payment_status VARCHAR(32) DEFAULT '未回款',
  payment_amount DECIMAL(12,2) DEFAULT 0,
  unpaid_amount DECIMAL(12,2) DEFAULT 0,
  archive_status VARCHAR(32) DEFAULT '未上传',
  current_progress VARCHAR(64) DEFAULT '待交底',
  submit_date DATE DEFAULT NULL,
  acceptance_date DATE DEFAULT NULL,
  authorization_date DATE DEFAULT NULL,
  patent_number VARCHAR(100) DEFAULT NULL,
  owner_name VARCHAR(64) DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_operator_customer (operator_customer),
  INDEX idx_operator_belong_company (belong_company),
  INDEX idx_operator_payment_status (payment_status),
  INDEX idx_operator_archive_status (archive_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_paper_tracking (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  paper_no VARCHAR(64) NOT NULL UNIQUE,
  customer_name VARCHAR(200) DEFAULT NULL,
  business_time DATE DEFAULT NULL,
  order_time DATE DEFAULT NULL,
  paper_title VARCHAR(300) NOT NULL,
  author_info VARCHAR(500) DEFAULT NULL,
  journal_name VARCHAR(200) DEFAULT NULL,
  journal_level VARCHAR(64) DEFAULT NULL,
  acceptance_status VARCHAR(64) DEFAULT '未收到',
  publish_date DATE DEFAULT NULL,
  indexed_status VARCHAR(64) DEFAULT '未检索',
  current_progress VARCHAR(64) DEFAULT '撰写中',
  owner_name VARCHAR(64) DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_paper_customer (customer_name),
  INDEX idx_paper_level (journal_level),
  INDEX idx_paper_indexed (indexed_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_excel_staging_file (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  file_name VARCHAR(255) NOT NULL UNIQUE,
  file_path VARCHAR(500) NOT NULL,
  file_size BIGINT DEFAULT 0,
  file_time DATETIME DEFAULT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sync_status VARCHAR(32) NOT NULL DEFAULT '待同步',
  synced_at DATETIME DEFAULT NULL,
  message VARCHAR(1000) DEFAULT NULL,
  INDEX idx_excel_sync_status (sync_status),
  INDEX idx_excel_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_excel_sync_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at DATETIME DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT '运行中',
  total_rows INT DEFAULT 0,
  inserted_rows INT DEFAULT 0,
  updated_rows INT DEFAULT 0,
  skipped_rows INT DEFAULT 0,
  failed_rows INT DEFAULT 0,
  message VARCHAR(2000) DEFAULT NULL,
  INDEX idx_sync_log_file (file_name),
  INDEX idx_sync_log_started (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO sys_user (username, password, real_name, role_code)
SELECT 'admin', '!INITIAL_ADMIN_PASSWORD_REQUIRED!', '系统管理员', 'system_admin'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_user WHERE username = 'admin');

INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'system_admin', '系统管理员', '系统根管理员，拥有全部权限'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'system_admin');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'super_admin', '超级管理员', '拥有全部业务功能权限'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'super_admin');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'operation_manager', '运营主管', '管理全部运营业务'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'operation_manager');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'sales_consultant', '销售顾问', '查看和新增本人名下销售业务'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'sales_consultant');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'investment_manager', '招商主管', '管理全部招商业务'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'investment_manager');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'investment_consultant', '招商顾问', '查看和新增本人名下招商业务'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'investment_consultant');

INSERT IGNORE INTO sys_permission (perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no) VALUES
('dashboard:view','运营大屏','menu',NULL,'GET:/api/dashboard/**',10),
('projects:view','项目台账','menu',NULL,'GET:/api/projects/**',20),
('projects:write','项目维护','button','projects:view','POST:/api/projects/**;PUT:/api/projects/**;DELETE:/api/projects/**',21),
('projects:sync','项目同步','button','projects:view','POST:/api/excel-staging/**',22),
('projects:export','下载报表','button','projects:view','GET:/api/projects/export',23),
('paper:view','论文跟踪','menu',NULL,'GET:/api/papers/**',30),
('paper:write','论文维护','button','paper:view','POST:/api/papers/**;PUT:/api/papers/**;DELETE:/api/papers/**',31),
('cert:view','体系认证','menu',NULL,'GET:/api/certifications/**',40),
('cert:write','认证维护','button','cert:view','POST:/api/certifications/**;PUT:/api/certifications/**;DELETE:/api/certifications/**',41),
('operatorPatent:view','运营商专利','menu',NULL,'GET:/api/operator-patents/**',50),
('operatorPatent:write','运营商专利维护','button','operatorPatent:view','POST:/api/operator-patents/**;PUT:/api/operator-patents/**;DELETE:/api/operator-patents/**',51),
('trademark:view','商标跟踪','menu',NULL,'GET:/api/trademarks/**',60),
('trademark:write','商标维护','button','trademark:view','POST:/api/trademarks/**;PUT:/api/trademarks/**;DELETE:/api/trademarks/**',61),
('files:view','材料归档','menu',NULL,'GET:/api/files/**',70),
('files:write','材料上传','button','files:view','POST:/api/files/**',71),
('costs:view','费用管理','menu',NULL,'GET:/api/costs/**',80),
('costs:write','费用维护','button','costs:view','POST:/api/costs/**',81),
('system:view','系统管理','menu',NULL,'GET:/api/system/**',900),
('system:write','系统维护','button','system:view','POST:/api/system/**;PUT:/api/system/**;DELETE:/api/system/**',901);

INSERT IGNORE INTO sys_role_permission (role_code, perm_code)
SELECT 'system_admin', perm_code FROM sys_permission;
INSERT IGNORE INTO sys_role_permission (role_code, perm_code) VALUES
('super_admin','dashboard:view'),('super_admin','projects:view'),('super_admin','projects:write'),('super_admin','projects:sync'),('super_admin','projects:export'),
('super_admin','paper:view'),('super_admin','paper:write'),('super_admin','cert:view'),('super_admin','cert:write'),('super_admin','operatorPatent:view'),('super_admin','operatorPatent:write'),
('super_admin','trademark:view'),('super_admin','trademark:write'),('super_admin','files:view'),('super_admin','files:write'),('super_admin','costs:view'),('super_admin','costs:write'),
('operation_manager','dashboard:view'),('operation_manager','projects:view'),('operation_manager','projects:write'),('operation_manager','projects:sync'),('operation_manager','projects:export'),
('operation_manager','paper:view'),('operation_manager','paper:write'),('operation_manager','cert:view'),('operation_manager','cert:write'),('operation_manager','operatorPatent:view'),('operation_manager','operatorPatent:write'),
('operation_manager','trademark:view'),('operation_manager','trademark:write'),('operation_manager','files:view'),('operation_manager','files:write'),('operation_manager','costs:view'),('operation_manager','costs:write'),
('investment_manager','dashboard:view'),('investment_manager','projects:view'),('investment_manager','projects:export'),
('sales_consultant','dashboard:view'),('sales_consultant','projects:view'),('sales_consultant','projects:export'),
('investment_consultant','dashboard:view');

INSERT IGNORE INTO sys_permission (perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no) VALUES
('opportunities:view','商机管理','menu',NULL,'GET:/api/opportunities/**',65),
('opportunities:write','商机维护','button','opportunities:view','POST:/api/opportunities/**;PUT:/api/opportunities/**;DELETE:/api/opportunities/**',66),
('quotations:view','报价单管理查看','menu','opportunities:view','GET:/api/quotations/**',68),
('quotations:write','报价单管理维护','button','quotations:view','POST:/api/quotations/**;PUT:/api/quotations/**;DELETE:/api/quotations/**',69),
('quotations:seal','报价单印章维护','button','quotations:view',NULL,70),
('quotations:company','报价公司维护','button','quotations:view',NULL,71),
('quotations:approve','报价单审批','button','quotations:view',NULL,72),
('announcements:view','信息发布','menu',NULL,'GET:/api/announcements/**',67),
('announcements:write','信息发布维护','button','announcements:view','POST:/api/announcements/**;PUT:/api/announcements/**;DELETE:/api/announcements/**',68),
('notifications:view','站内通知查看','button','dashboard:view','GET:/api/notifications/**;POST:/api/notifications/**',69),
('notifications:write','站内通知发送','button','operationTracking:view','POST:/api/operation-tracking/sales-daily/remind',70),
('globalPopup:view','全员弹窗提示','menu','announcements:view','GET:/api/global-popups/**',71),
('globalPopup:write','全员弹窗维护','button','globalPopup:view','POST:/api/global-popups/**;PUT:/api/global-popups/**;DELETE:/api/global-popups/**',72);

INSERT IGNORE INTO sys_role_permission (role_code, perm_code)
SELECT 'system_admin', perm_code FROM sys_permission WHERE perm_code IN ('opportunities:view','opportunities:write','announcements:view','announcements:write','notifications:view','notifications:write');
INSERT IGNORE INTO sys_role_permission (role_code, perm_code) VALUES
('super_admin','opportunities:view'),('super_admin','opportunities:write'),
('operation_manager','opportunities:view'),('operation_manager','opportunities:write'),
('investment_manager','opportunities:view'),('investment_manager','opportunities:write'),
('sales_consultant','opportunities:view'),('sales_consultant','opportunities:write'),
('system_admin','quotations:view'),('system_admin','quotations:write'),('system_admin','quotations:seal'),('system_admin','quotations:company'),('system_admin','quotations:approve'),
('super_admin','quotations:view'),('super_admin','quotations:write'),('super_admin','quotations:seal'),('super_admin','quotations:company'),('super_admin','quotations:approve'),
('operation_manager','quotations:view'),('operation_manager','quotations:write'),('operation_manager','quotations:seal'),('operation_manager','quotations:company'),('operation_manager','quotations:approve'),
('admin','quotations:view'),('admin','quotations:write'),('admin','quotations:seal'),('admin','quotations:company'),('admin','quotations:approve'),
('sales_manager','quotations:view'),('sales_manager','quotations:write'),('sales_manager','quotations:seal'),('sales_manager','quotations:company'),('sales_manager','quotations:approve'),
('sales_consultant','quotations:view'),('sales_consultant','quotations:write'),('sales_consultant','quotations:seal'),
('investment_consultant','opportunities:view'),('investment_consultant','opportunities:write'),
('super_admin','announcements:view'),('super_admin','announcements:write'),
('operation_manager','announcements:view'),('operation_manager','announcements:write'),
('investment_manager','announcements:view'),
('sales_consultant','announcements:view'),
('investment_consultant','announcements:view'),
('super_admin','notifications:view'),('super_admin','notifications:write'),
('operation_manager','notifications:view'),('operation_manager','notifications:write'),
('business_admin','notifications:view'),('business_admin','notifications:write'),
('sales_consultant','notifications:view'),
('investment_manager','notifications:view'),
('investment_consultant','notifications:view'),
('system_admin','globalPopup:view'),('system_admin','globalPopup:write'),
('super_admin','globalPopup:view'),('super_admin','globalPopup:write'),
('business_admin','globalPopup:view'),('business_admin','globalPopup:write'),
('operation_manager','globalPopup:view'),('operation_manager','globalPopup:write');

INSERT INTO biz_project (project_no, project_name, project_type, company_name, owner_name, status, current_stage, priority, planned_finish_date, latest_progress)
SELECT 'P20260001', '公司项目运营与成果资产管理系统', '软著', '亿动优创', '系统管理员', '进行中', '系统开发', '高', DATE_ADD(CURDATE(), INTERVAL 30 DAY), '系统已完成基础环境配置，进入开发阶段'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM biz_project WHERE project_no = 'P20260001');
CREATE TABLE IF NOT EXISTS biz_operation_report (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  report_type VARCHAR(32) NOT NULL,
  period_label VARCHAR(100) NOT NULL,
  report_scope VARCHAR(100) DEFAULT NULL,
  content TEXT,
  status VARCHAR(32) NOT NULL DEFAULT '草稿',
  owner_id BIGINT DEFAULT NULL,
  owner_name VARCHAR(100) DEFAULT NULL,
  source_label VARCHAR(255) DEFAULT NULL,
  source_snapshot_json TEXT DEFAULT NULL,
  ai_analysis TEXT DEFAULT NULL,
  evidence_prompt_json TEXT DEFAULT NULL,
  regenerate_count INT NOT NULL DEFAULT 0,
  last_regenerated_at DATETIME DEFAULT NULL,
  generated_at DATETIME DEFAULT NULL,
  generated_by BIGINT DEFAULT NULL,
  generated_by_name VARCHAR(100) DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_report_type (report_type),
  INDEX idx_report_owner (owner_id),
  INDEX idx_report_period (period_label)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_operation_report_stat_snapshot (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  report_type VARCHAR(32) NOT NULL,
  period_label VARCHAR(100) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  generated_by BIGINT DEFAULT NULL,
  generated_by_name VARCHAR(100) DEFAULT NULL,
  snapshot_json MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_report_stat_type_period (report_type, period_label),
  INDEX idx_report_stat_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_work_daily (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  period_label VARCHAR(100) NOT NULL,
  work_day VARCHAR(32) NOT NULL,
  row_no INT NOT NULL DEFAULT 1,
  project VARCHAR(255) DEFAULT NULL,
  target_count INT DEFAULT NULL,
  actual_count INT DEFAULT NULL,
  connected_count INT DEFAULT NULL,
  completed_content TEXT,
  remark TEXT,
  plan_finish_date DATE DEFAULT NULL,
  owner_id BIGINT DEFAULT NULL,
  owner_name VARCHAR(100) DEFAULT NULL,
  finalized_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  active_record_key VARCHAR(500) GENERATED ALWAYS AS (
    CASE WHEN deleted=0 THEN CONCAT(period_label,'|',work_day,'|',IFNULL(owner_id,0),'|',IFNULL(project,'')) ELSE NULL END
  ) STORED,
  UNIQUE INDEX uk_work_daily_active_record (active_record_key),
  INDEX idx_work_daily_period (period_label),
  INDEX idx_work_daily_owner (owner_id),
  INDEX idx_work_daily_day (work_day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
