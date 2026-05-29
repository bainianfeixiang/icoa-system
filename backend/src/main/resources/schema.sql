CREATE DATABASE IF NOT EXISTS icoa DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE icoa;

CREATE TABLE IF NOT EXISTS sys_user (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(64) NOT NULL UNIQUE,
  password VARCHAR(128) NOT NULL,
  real_name VARCHAR(64) NOT NULL,
  phone VARCHAR(32) DEFAULT NULL,
  email VARCHAR(100) DEFAULT NULL,
  role_code VARCHAR(32) NOT NULL DEFAULT 'staff',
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

CREATE TABLE IF NOT EXISTS biz_project (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_no VARCHAR(64) NOT NULL UNIQUE,
  excel_seq VARCHAR(64) DEFAULT NULL,
  project_name VARCHAR(200) NOT NULL,
  project_type VARCHAR(32) NOT NULL,
  customer_name VARCHAR(200) DEFAULT NULL,
  business_time DATE DEFAULT NULL,
  order_time DATE DEFAULT NULL,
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
  INDEX idx_project_owner (owner_id),
  INDEX idx_project_plan_date (planned_finish_date),
  INDEX idx_project_source_sheet (source_sheet)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_task (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT NOT NULL,
  task_name VARCHAR(200) NOT NULL,
  assignee_id BIGINT DEFAULT NULL,
  assignee_name VARCHAR(64) DEFAULT NULL,
  status VARCHAR(32) NOT NULL DEFAULT '待处理',
  priority VARCHAR(16) NOT NULL DEFAULT '中',
  due_date DATE DEFAULT NULL,
  finished_at DATETIME DEFAULT NULL,
  result_note VARCHAR(1000) DEFAULT NULL,
  remark VARCHAR(1000) DEFAULT NULL,
  created_by BIGINT DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted TINYINT NOT NULL DEFAULT 0,
  INDEX idx_task_project (project_id),
  INDEX idx_task_assignee (assignee_id),
  INDEX idx_task_status (status),
  INDEX idx_task_due_date (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS biz_file (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT DEFAULT NULL,
  task_id BIGINT DEFAULT NULL,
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
  INDEX idx_file_project (project_id),
  INDEX idx_file_task (task_id)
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
SELECT 'admin', 'admin123', '系统管理员', 'admin'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_user WHERE username = 'admin');

INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'admin', '系统管理员', '拥有全部系统权限'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'admin');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'operator', '运营人员', '可维护项目运营数据'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'operator');
INSERT INTO sys_role (role_code, role_name, role_desc)
SELECT 'viewer', '只读用户', '仅查看和下载'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE role_code = 'viewer');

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
('files:view','材料归档','menu',NULL,'GET:/api/files/**',60),
('files:write','材料上传','button','files:view','POST:/api/files/**',61),
('costs:view','费用管理','menu',NULL,'GET:/api/costs/**',70),
('costs:write','费用维护','button','costs:view','POST:/api/costs/**',71),
('system:view','系统管理','menu',NULL,'GET:/api/system/**',900),
('system:write','系统维护','button','system:view','POST:/api/system/**;PUT:/api/system/**;DELETE:/api/system/**',901);

INSERT IGNORE INTO sys_role_permission (role_code, perm_code)
SELECT 'admin', perm_code FROM sys_permission;
INSERT IGNORE INTO sys_role_permission (role_code, perm_code) VALUES
('operator','dashboard:view'),('operator','projects:view'),('operator','projects:write'),('operator','projects:sync'),('operator','projects:export'),
('operator','paper:view'),('operator','paper:write'),('operator','cert:view'),('operator','cert:write'),('operator','operatorPatent:view'),('operator','operatorPatent:write'),
('operator','files:view'),('operator','files:write'),('operator','costs:view'),('operator','costs:write'),
('viewer','dashboard:view'),('viewer','projects:view'),('viewer','projects:export'),('viewer','paper:view'),('viewer','cert:view'),('viewer','operatorPatent:view'),('viewer','files:view'),('viewer','costs:view');

INSERT INTO biz_project (project_no, project_name, project_type, company_name, owner_name, status, current_stage, priority, planned_finish_date, latest_progress)
SELECT 'P20260001', '公司项目运营与成果资产管理系统', '软著', '亿动优创', '系统管理员', '进行中', '系统开发', '高', DATE_ADD(CURDATE(), INTERVAL 30 DAY), '系统已完成基础环境配置，进入开发阶段'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM biz_project WHERE project_no = 'P20260001');
