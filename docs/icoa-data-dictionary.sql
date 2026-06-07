-- ============================================================
-- icoa-system 完整数据库数据字典
-- 数据库: icoa
-- 字符集: utf8mb4
-- 引擎: InnoDB
-- 说明: 亿动优创 - 公司项目运营与成果资产管理系统
-- 表数量: 19 张
-- 生成日期: 2026-05-30
-- 使用方法: Navicat Data Modeler 3 → File → Import → SQL File
-- ============================================================

CREATE DATABASE IF NOT EXISTS icoa
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

USE icoa;

-- ============================================================
-- 模块一: 系统管理 (4 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 1: sys_user — 系统用户表
-- 说明: 存储所有系统用户账号、角色、联系方式
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_user (
  id           BIGINT        PRIMARY KEY AUTO_INCREMENT  COMMENT '用户ID',
  username     VARCHAR(64)   NOT NULL UNIQUE             COMMENT '登录用户名',
  password     VARCHAR(128)  NOT NULL                    COMMENT '登录密码（BCrypt加密）',
  real_name    VARCHAR(64)   NOT NULL                    COMMENT '真实姓名',
  phone        VARCHAR(32)   DEFAULT NULL                COMMENT '手机号码',
  email        VARCHAR(100)  DEFAULT NULL                COMMENT '电子邮箱',
  role_code    VARCHAR(32)   NOT NULL DEFAULT 'staff'    COMMENT '角色编码，关联sys_role.role_code',
  status       VARCHAR(16)   NOT NULL DEFAULT 'enabled'  COMMENT '状态: enabled启用, disabled禁用',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统用户表';

-- ------------------------------------------------------------
-- 表 2: sys_role — 系统角色表
-- 说明: 定义系统角色及权限范围
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_role (
  id           BIGINT        PRIMARY KEY AUTO_INCREMENT  COMMENT '角色ID',
  role_code    VARCHAR(64)   NOT NULL UNIQUE             COMMENT '角色编码，如admin/operator/viewer',
  role_name    VARCHAR(100)  NOT NULL                    COMMENT '角色名称',
  role_desc    VARCHAR(500)  DEFAULT NULL                COMMENT '角色描述',
  status       VARCHAR(16)   NOT NULL DEFAULT 'enabled'  COMMENT '状态: enabled启用, disabled禁用',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统角色表';

-- ------------------------------------------------------------
-- 表 3: sys_permission — 系统权限表
-- 说明: 定义系统功能权限，包含API路径匹配规则
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_permission (
  id           BIGINT        PRIMARY KEY AUTO_INCREMENT  COMMENT '权限ID',
  perm_code    VARCHAR(100)  NOT NULL UNIQUE             COMMENT '权限编码，如projects:view',
  perm_name    VARCHAR(100)  NOT NULL                    COMMENT '权限名称',
  perm_type    VARCHAR(32)   NOT NULL DEFAULT 'menu'     COMMENT '权限类型: menu菜单, button按钮',
  parent_code  VARCHAR(100)  DEFAULT NULL                COMMENT '父级权限编码',
  path_pattern VARCHAR(200)  DEFAULT NULL                COMMENT 'API路径匹配，格式METHOD:/path/**，分号分隔',
  sort_no      INT           DEFAULT 0                   COMMENT '排序号',
  status       VARCHAR(16)   NOT NULL DEFAULT 'enabled'  COMMENT '状态: enabled启用, disabled禁用',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统权限表';

-- ------------------------------------------------------------
-- 表 4: sys_role_permission — 角色-权限关联表
-- 说明: 角色与权限的多对多关系
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_role_permission (
  id           BIGINT        PRIMARY KEY AUTO_INCREMENT  COMMENT '关联ID',
  role_code    VARCHAR(64)   NOT NULL                    COMMENT '角色编码',
  perm_code    VARCHAR(100)  NOT NULL                    COMMENT '权限编码',
  UNIQUE KEY uk_role_perm (role_code, perm_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='角色-权限关联表';

-- ============================================================
-- 模块二: 项目运营 (4 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 5: biz_project — 项目台账表
-- 说明: 核心业务表，记录所有项目全生命周期信息
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_project (
  id                 BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '项目ID',
  project_no         VARCHAR(64)    NOT NULL UNIQUE            COMMENT '项目编号，格式P+日期+序号',
  excel_seq          VARCHAR(64)    DEFAULT NULL               COMMENT 'Excel导入序号',
  project_name       VARCHAR(200)   NOT NULL                   COMMENT '项目名称',
  project_type       VARCHAR(32)    NOT NULL                   COMMENT '项目类型: 论文/软著/认证/专利/其他',
  customer_name      VARCHAR(200)   DEFAULT NULL               COMMENT '客户名称',
  business_time      DATE           DEFAULT NULL               COMMENT '商机时间',
  order_time         DATE           DEFAULT NULL               COMMENT '落单时间',
  project_amount     DECIMAL(12,2)  DEFAULT 0                  COMMENT '项目金额(元)',
  purchase_unit      VARCHAR(200)   DEFAULT NULL               COMMENT '采购单位',
  purchase_amount    DECIMAL(12,2)  DEFAULT 0                  COMMENT '采购额(元)',
  net_sales_amount   DECIMAL(12,2)  DEFAULT 0                  COMMENT '净销售额(元) = 项目金额 - 采购额',
  payment_time       DATE           DEFAULT NULL               COMMENT '回款时间',
  payment_amount     DECIMAL(12,2)  DEFAULT 0                  COMMENT '回款金额(元)',
  unpaid_amount      DECIMAL(12,2)  DEFAULT 0                  COMMENT '未回款金额(元)',
  company_name       VARCHAR(200)   DEFAULT NULL               COMMENT '归属公司',
  department_name    VARCHAR(100)   DEFAULT NULL               COMMENT '归属部门',
  owner_id           BIGINT         DEFAULT NULL               COMMENT '负责人ID',
  owner_name         VARCHAR(64)    DEFAULT NULL               COMMENT '负责人姓名',
  status             VARCHAR(32)    NOT NULL DEFAULT '进行中'    COMMENT '项目状态',
  current_stage      VARCHAR(64)    DEFAULT NULL               COMMENT '当前阶段',
  priority           VARCHAR(16)    NOT NULL DEFAULT '中'       COMMENT '优先级: 高/中/低',
  start_date         DATE           DEFAULT NULL               COMMENT '开始日期',
  planned_finish_date DATE          DEFAULT NULL               COMMENT '计划完成日期',
  actual_finish_date DATE           DEFAULT NULL               COMMENT '实际完成日期',
  latest_progress    VARCHAR(1000)  DEFAULT NULL               COMMENT '最新进度说明',
  risk_note          VARCHAR(1000)  DEFAULT NULL               COMMENT '风险备注',
  remark             VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  source_sheet       VARCHAR(64)    DEFAULT NULL               COMMENT '来源Excel工作表名',
  external_status    VARCHAR(100)   DEFAULT NULL               COMMENT '外部状态',
  created_by         BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_by_name    VARCHAR(100)   DEFAULT NULL               COMMENT '创建人姓名',
  created_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted            TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记: 0未删除, 1已删除',
  INDEX idx_project_type (project_type),
  INDEX idx_project_status (status),
  INDEX idx_project_owner (owner_id),
  INDEX idx_project_plan_date (planned_finish_date),
  INDEX idx_project_source_sheet (source_sheet)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目台账表';

-- ------------------------------------------------------------
-- 表 6: biz_task — 项目任务表
-- 说明: 项目下挂的子任务，记录任务分配与执行
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_task (
  id           BIGINT         PRIMARY KEY AUTO_INCREMENT  COMMENT '任务ID',
  project_id   BIGINT         NOT NULL                    COMMENT '所属项目ID',
  task_name    VARCHAR(200)   NOT NULL                    COMMENT '任务名称',
  assignee_id  BIGINT         DEFAULT NULL               COMMENT '指派人ID',
  assignee_name VARCHAR(64)   DEFAULT NULL               COMMENT '指派人姓名',
  status       VARCHAR(32)    NOT NULL DEFAULT '待处理'    COMMENT '任务状态: 待处理/进行中/已完成',
  priority     VARCHAR(16)    NOT NULL DEFAULT '中'       COMMENT '优先级: 高/中/低',
  due_date     DATE           DEFAULT NULL               COMMENT '截止日期',
  finished_at  DATETIME       DEFAULT NULL               COMMENT '完成时间',
  result_note  VARCHAR(1000)  DEFAULT NULL               COMMENT '完成结果说明',
  remark       VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  created_by   BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted      TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_task_project (project_id),
  INDEX idx_task_assignee (assignee_id),
  INDEX idx_task_status (status),
  INDEX idx_task_due_date (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目任务表';

-- ------------------------------------------------------------
-- 表 7: biz_file — 通用文件表
-- 说明: 通用文件上传归档，关联项目或任务
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_file (
  id           BIGINT         PRIMARY KEY AUTO_INCREMENT  COMMENT '文件ID',
  project_id   BIGINT         DEFAULT NULL               COMMENT '所属项目ID',
  task_id      BIGINT         DEFAULT NULL               COMMENT '所属任务ID',
  file_name    VARCHAR(255)   NOT NULL                    COMMENT '文件名',
  file_type    VARCHAR(64)    DEFAULT NULL               COMMENT '文件类型/扩展名',
  file_path    VARCHAR(500)   NOT NULL                    COMMENT '服务器存储路径',
  file_url     VARCHAR(500)   NOT NULL                    COMMENT '文件访问URL',
  file_size    BIGINT         DEFAULT 0                   COMMENT '文件大小(字节)',
  version_no   VARCHAR(32)    DEFAULT '1.0'              COMMENT '版本号',
  uploader_id  BIGINT         DEFAULT NULL               COMMENT '上传人ID',
  uploaded_at  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  remark       VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  deleted      TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_file_project (project_id),
  INDEX idx_file_task (task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='通用文件表';

-- ------------------------------------------------------------
-- 表 8: biz_cost — 项目费用表
-- 说明: 记录项目相关的各类费用支出
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_cost (
  id              BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '费用ID',
  project_id      BIGINT         NOT NULL                   COMMENT '所属项目ID',
  cost_type       VARCHAR(32)    NOT NULL                   COMMENT '费用类型: 官费/代理费/其他',
  amount          DECIMAL(12,2)  NOT NULL DEFAULT 0         COMMENT '费用金额(元)',
  payable_date    DATE           DEFAULT NULL               COMMENT '应付日期',
  paid_date       DATE           DEFAULT NULL               COMMENT '实付日期',
  payment_status  VARCHAR(32)    NOT NULL DEFAULT '未付款'    COMMENT '付款状态: 未付款/已付款',
  invoice_status  VARCHAR(32)    NOT NULL DEFAULT '未开票'    COMMENT '发票状态: 未开票/已开票',
  voucher_file_id BIGINT         DEFAULT NULL               COMMENT '凭证文件ID',
  remark          VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  created_by      BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted         TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_cost_project (project_id),
  INDEX idx_cost_type (cost_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目费用表';

-- ============================================================
-- 模块三: 审计日志 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 9: biz_project_log — 项目操作日志表
-- 说明: 记录项目变更的操作日志（预留表，当前代码未写入）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_project_log (
  id            BIGINT         PRIMARY KEY AUTO_INCREMENT  COMMENT '日志ID',
  project_id    BIGINT         NOT NULL                    COMMENT '所属项目ID',
  action        VARCHAR(100)   NOT NULL                    COMMENT '操作动作',
  content       VARCHAR(1000)  DEFAULT NULL               COMMENT '操作内容',
  operator_id   BIGINT         DEFAULT NULL               COMMENT '操作人ID',
  operator_name VARCHAR(64)    DEFAULT NULL               COMMENT '操作人姓名',
  created_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  INDEX idx_log_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目操作日志表（预留）';

-- ============================================================
-- 模块四: 体系认证 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 10: biz_certification — 体系认证表
-- 说明: 记录企业体系认证全生命周期数据（ISO/CMMI等）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_certification (
  id                   BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '认证ID',
  cert_no              VARCHAR(64)    NOT NULL UNIQUE            COMMENT '认证编号',
  certified_company    VARCHAR(200)   NOT NULL                   COMMENT '获证企业名称',
  certification_body   VARCHAR(200)   DEFAULT NULL               COMMENT '认证机构',
  certification_subject VARCHAR(200)  DEFAULT NULL               COMMENT '认证体系名称',
  certification_standard VARCHAR(200)  DEFAULT NULL              COMMENT '认证标准',
  customer_contact     VARCHAR(100)   DEFAULT NULL               COMMENT '客户联系人',
  customer_phone       VARCHAR(100)   DEFAULT NULL               COMMENT '客户联系电话',
  certificate_no       VARCHAR(100)   DEFAULT NULL               COMMENT '证书编号',
  cert_price           DECIMAL(12,2)  DEFAULT 0                  COMMENT '认证报价(元)',
  purchase_price       DECIMAL(12,2)  DEFAULT 0                  COMMENT '采购成本(元)',
  net_sales_amount     DECIMAL(12,2)  DEFAULT 0                  COMMENT '净销售额(元)',
  initial_audit_date   DATE           DEFAULT NULL               COMMENT '初审日期',
  issue_date           DATE           DEFAULT NULL               COMMENT '发证日期',
  expiry_date          DATE           DEFAULT NULL               COMMENT '证书到期日期',
  annual_review_plan   VARCHAR(1000)  DEFAULT NULL               COMMENT '年审计划',
  next_review_date     DATE           DEFAULT NULL               COMMENT '下次监审日期',
  status               VARCHAR(32)    NOT NULL DEFAULT '审核安排中' COMMENT '状态',
  owner_name           VARCHAR(64)    DEFAULT NULL               COMMENT '负责人',
  remark               VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  created_by           BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_by_name      VARCHAR(100)   DEFAULT NULL               COMMENT '创建人姓名',
  created_at           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted              TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_cert_company (certified_company),
  INDEX idx_cert_status (status),
  INDEX idx_cert_next_review (next_review_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='体系认证表';

-- ============================================================
-- 模块五: 运营商专利 (2 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 11: biz_operator_patent — 运营商专利表
-- 说明: 记录运营商专利申请全流程管理
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_operator_patent (
  id                   BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '专利ID',
  patent_no            VARCHAR(64)    NOT NULL UNIQUE            COMMENT '专利编号',
  operator_customer    VARCHAR(200)   DEFAULT NULL               COMMENT '运营商客户',
  belong_company       VARCHAR(200)   DEFAULT NULL               COMMENT '归属公司',
  client_company_contact VARCHAR(100) DEFAULT NULL               COMMENT '客户公司联系人',
  patent_name          VARCHAR(200)   NOT NULL                   COMMENT '专利名称',
  patent_type          VARCHAR(64)    DEFAULT NULL               COMMENT '专利类型: 发明/实用新型/外观',
  technical_direction  VARCHAR(200)   DEFAULT NULL               COMMENT '技术方向',
  patent_summary       TEXT           DEFAULT NULL               COMMENT '专利摘要',
  technical_contact    VARCHAR(100)   DEFAULT NULL               COMMENT '技术联系人',
  customer_contact     VARCHAR(100)   DEFAULT NULL               COMMENT '客户联系人',
  inventors            VARCHAR(500)   DEFAULT NULL               COMMENT '发明人',
  disclosure_status    VARCHAR(32)    DEFAULT '未提供'            COMMENT '交底书状态: 未提供/已提供/审核中',
  search_report_status VARCHAR(32)    DEFAULT '未检索'            COMMENT '检索报告状态: 未检索/检索中/已出具',
  quote_amount         DECIMAL(12,2)  DEFAULT 0                  COMMENT '报价金额(元)',
  order_amount         DECIMAL(12,2)  DEFAULT 0                  COMMENT '订单金额(元)',
  purchase_cost        DECIMAL(12,2)  DEFAULT 0                  COMMENT '采购成本(元)',
  purchase_amount      DECIMAL(12,2)  DEFAULT 0                  COMMENT '采购金额(元)',
  net_sales_amount     DECIMAL(12,2)  DEFAULT 0                  COMMENT '净销售额(元)',
  payment_status       VARCHAR(32)    DEFAULT '未回款'            COMMENT '回款状态: 未回款/部分回款/已回款',
  payment_amount       DECIMAL(12,2)  DEFAULT 0                  COMMENT '回款金额(元)',
  unpaid_amount        DECIMAL(12,2)  DEFAULT 0                  COMMENT '未回款金额(元)',
  archive_status       VARCHAR(32)    DEFAULT '未上传'            COMMENT '归档状态: 未上传/部分上传/已归档',
  current_progress     VARCHAR(64)    DEFAULT '待交底'            COMMENT '当前进度',
  submit_date          DATE           DEFAULT NULL               COMMENT '提交日期',
  acceptance_date      DATE           DEFAULT NULL               COMMENT '受理日期',
  authorization_date   DATE           DEFAULT NULL               COMMENT '授权日期',
  patent_number        VARCHAR(100)   DEFAULT NULL               COMMENT '专利号（授权后）',
  owner_name           VARCHAR(64)    DEFAULT NULL               COMMENT '负责人',
  remark               VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  created_by           BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_by_name      VARCHAR(100)   DEFAULT NULL               COMMENT '创建人姓名',
  created_at           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at           DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted              TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_operator_customer (operator_customer),
  INDEX idx_operator_belong_company (belong_company),
  INDEX idx_operator_payment_status (payment_status),
  INDEX idx_operator_archive_status (archive_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营商专利表';

-- ------------------------------------------------------------
-- 表 12: biz_operator_patent_file — 运营商专利文件表
-- 说明: 专利交底书、检索报告等附件
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_operator_patent_file (
  id                  BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '文件ID',
  operator_patent_id  BIGINT         NOT NULL                   COMMENT '所属专利ID',
  file_category       VARCHAR(32)    NOT NULL                   COMMENT '文件分类: 交底书/检索报告',
  file_name           VARCHAR(255)   NOT NULL                   COMMENT '文件名',
  file_type           VARCHAR(100)   DEFAULT NULL               COMMENT '文件MIME类型',
  file_path           VARCHAR(500)   NOT NULL                   COMMENT '服务器存储路径',
  file_url            VARCHAR(500)   NOT NULL                   COMMENT '文件访问URL',
  file_size           BIGINT         DEFAULT 0                  COMMENT '文件大小(字节)',
  uploaded_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  deleted             TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_operator_patent_file_ref (operator_patent_id),
  INDEX idx_operator_patent_file_category (file_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='运营商专利文件表';

-- ============================================================
-- 模块六: 论文跟踪 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 13: biz_paper_tracking — 论文跟踪表
-- 说明: 记录学术论文投稿、录用、收录全流程
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_paper_tracking (
  id               BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '论文ID',
  paper_no         VARCHAR(64)    NOT NULL UNIQUE            COMMENT '论文编号',
  customer_name    VARCHAR(200)   DEFAULT NULL               COMMENT '客户名称',
  business_time    DATE           DEFAULT NULL               COMMENT '商机时间',
  order_time       DATE           DEFAULT NULL               COMMENT '落单时间',
  paper_title      VARCHAR(300)   NOT NULL                   COMMENT '论文标题',
  author_info      VARCHAR(500)   DEFAULT NULL               COMMENT '作者信息',
  journal_name     VARCHAR(200)   DEFAULT NULL               COMMENT '期刊名称',
  journal_level    VARCHAR(64)    DEFAULT NULL               COMMENT '期刊级别: SCI/EI/核心/普通',
  acceptance_status VARCHAR(64)   DEFAULT '未收到'            COMMENT '录用状态: 未收到/已投稿/审稿中/已录用',
  publish_date     DATE           DEFAULT NULL               COMMENT '发表日期',
  indexed_status   VARCHAR(64)    DEFAULT '未检索'            COMMENT '收录状态: 未检索/已收录/未收录',
  current_progress VARCHAR(64)    DEFAULT '撰写中'            COMMENT '当前进度',
  owner_name       VARCHAR(64)    DEFAULT NULL               COMMENT '负责人',
  remark           VARCHAR(1000)  DEFAULT NULL               COMMENT '备注',
  created_by       BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_by_name  VARCHAR(100)   DEFAULT NULL               COMMENT '创建人姓名',
  created_at       DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at       DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted          TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_paper_customer (customer_name),
  INDEX idx_paper_level (journal_level),
  INDEX idx_paper_indexed (indexed_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='论文跟踪表';

-- ============================================================
-- 模块七: 合同管理 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 14: biz_contract — 合同管理表
-- 说明: 记录合同全生命周期，关联项目/认证/专利/论文
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_contract (
  id                BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '合同ID',
  contract_no       VARCHAR(64)    NOT NULL UNIQUE            COMMENT '合同编号，格式HT-序号',
  contract_name     VARCHAR(200)   NOT NULL                   COMMENT '合同名称',
  contract_type     VARCHAR(64)    DEFAULT NULL               COMMENT '合同类型',
  customer_name     VARCHAR(200)   DEFAULT NULL               COMMENT '客户名称',
  client_company    VARCHAR(200)   DEFAULT NULL               COMMENT '客户公司',
  contact_name      VARCHAR(100)   DEFAULT NULL               COMMENT '联系人',
  contact_phone     VARCHAR(64)    DEFAULT NULL               COMMENT '联系电话',
  related_biz_type  VARCHAR(64)    DEFAULT NULL               COMMENT '关联业务类型: PROJECT/PAPER/CERT/PATENT',
  related_biz_no    VARCHAR(100)   DEFAULT NULL               COMMENT '关联业务编号',
  related_biz_name  VARCHAR(200)   DEFAULT NULL               COMMENT '关联业务名称',
  contract_amount   DECIMAL(12,2)  DEFAULT 0                  COMMENT '合同金额(元)',
  purchase_amount   DECIMAL(12,2)  DEFAULT 0                  COMMENT '采购金额(元)',
  payment_amount    DECIMAL(12,2)  DEFAULT 0                  COMMENT '已回款金额(元)',
  unpaid_amount     DECIMAL(12,2)  DEFAULT 0                  COMMENT '未回款金额(元)',
  invoice_amount    DECIMAL(12,2)  DEFAULT 0                  COMMENT '已开票金额(元)',
  uninvoiced_amount DECIMAL(12,2)  DEFAULT 0                  COMMENT '未开票金额(元)',
  contract_status   VARCHAR(64)    DEFAULT NULL               COMMENT '合同状态',
  payment_status    VARCHAR(64)    DEFAULT NULL               COMMENT '回款状态',
  invoice_status    VARCHAR(64)    DEFAULT NULL               COMMENT '发票状态',
  sign_date         DATE           DEFAULT NULL               COMMENT '签订日期',
  effective_date    DATE           DEFAULT NULL               COMMENT '生效日期',
  expiry_date       DATE           DEFAULT NULL               COMMENT '到期日期',
  next_payment_date DATE           DEFAULT NULL               COMMENT '下次回款日期',
  risk_note         VARCHAR(500)   DEFAULT NULL               COMMENT '风险备注',
  remark            TEXT           DEFAULT NULL               COMMENT '备注',
  created_by        BIGINT         DEFAULT NULL               COMMENT '创建人ID',
  created_by_name   VARCHAR(100)   DEFAULT NULL               COMMENT '创建人姓名',
  created_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted           TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='合同管理表';

-- ============================================================
-- 模块八: 业务附件 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 15: biz_business_file — 业务文件表
-- 说明: 通用业务附件表，按业务类型+业务ID关联项目/合同/认证/论文
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_business_file (
  id            BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '文件ID',
  biz_type      VARCHAR(64)    NOT NULL                   COMMENT '业务类型: PROJECT/PAPER/CERT/CONTRACT',
  biz_id        BIGINT         NOT NULL                   COMMENT '业务记录ID',
  file_category VARCHAR(64)    NOT NULL                   COMMENT '文件分类: 合同扫描件/发票/付款凭证/交底书等',
  file_name     VARCHAR(255)   NOT NULL                   COMMENT '文件名',
  file_type     VARCHAR(100)   DEFAULT NULL               COMMENT '文件MIME类型',
  file_path     VARCHAR(500)   NOT NULL                   COMMENT '服务器存储路径',
  file_url      VARCHAR(500)   NOT NULL                   COMMENT '文件访问URL',
  file_size     BIGINT         DEFAULT 0                  COMMENT '文件大小(字节)',
  uploaded_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  deleted       TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_business_file_ref (biz_type, biz_id),
  INDEX idx_business_file_category (file_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='业务附件表';

-- ============================================================
-- 模块九: 知识库 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 16: biz_knowledge_file — 知识库文件表
-- 说明: 存储知识库分类文档
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_knowledge_file (
  id            BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '文件ID',
  title         VARCHAR(255)   NOT NULL                   COMMENT '文件标题',
  category      VARCHAR(100)   NOT NULL                   COMMENT '知识分类: 论文知识/认证知识/技术知识/专利知识/模板',
  owner         VARCHAR(100)   DEFAULT NULL               COMMENT '所有者',
  summary       VARCHAR(1000)  DEFAULT NULL               COMMENT '文件摘要',
  file_name     VARCHAR(255)   NOT NULL                   COMMENT '文件名',
  file_type     VARCHAR(100)   DEFAULT NULL               COMMENT '文件MIME类型',
  file_path     VARCHAR(500)   NOT NULL                   COMMENT '服务器存储路径',
  file_url      VARCHAR(500)   NOT NULL                   COMMENT '文件访问URL',
  file_size     BIGINT         DEFAULT 0                  COMMENT '文件大小(字节)',
  uploader_id   BIGINT         DEFAULT NULL               COMMENT '上传人ID',
  uploader_name VARCHAR(100)   DEFAULT NULL               COMMENT '上传人姓名',
  uploaded_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  deleted       TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  INDEX idx_knowledge_category (category),
  INDEX idx_knowledge_uploader (uploader_id),
  INDEX idx_knowledge_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='知识库文件表';

-- ============================================================
-- 模块十: 周报月报 (1 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 17: biz_operation_report — 周报月报表
-- 说明: 存储运营人员的周报/月报内容
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_operation_report (
  id            BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '报告ID',
  title         VARCHAR(255)   NOT NULL                   COMMENT '报告标题',
  report_type   VARCHAR(32)    NOT NULL                   COMMENT '报告类型: weekly周报/monthly月报',
  period_label  VARCHAR(100)   NOT NULL                   COMMENT '周期标签，如2026-W22',
  report_scope  VARCHAR(100)   DEFAULT NULL               COMMENT '报告范围',
  content       TEXT                                      COMMENT '报告内容（支持富文本）',
  status        VARCHAR(32)    NOT NULL DEFAULT '草稿'    COMMENT '状态: 草稿/已提交',
  owner_id      BIGINT         DEFAULT NULL               COMMENT '报告人ID',
  owner_name    VARCHAR(100)   DEFAULT NULL               COMMENT '报告人姓名',
  created_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted       TINYINT        NOT NULL DEFAULT 0         COMMENT '软删除标记',
  UNIQUE KEY uk_report_title_active (title, deleted),
  INDEX idx_report_type (report_type),
  INDEX idx_report_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='周报月报表';

-- ============================================================
-- 模块十一: Excel 导入 (2 张表)
-- ============================================================

-- ------------------------------------------------------------
-- 表 18: biz_excel_staging_file — Excel暂存文件表
-- 说明: 记录上传的待同步Excel文件
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_excel_staging_file (
  id            BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '暂存文件ID',
  file_name     VARCHAR(255)   NOT NULL UNIQUE            COMMENT '文件名',
  file_path     VARCHAR(500)   NOT NULL                   COMMENT '服务器存储路径',
  file_size     BIGINT         DEFAULT 0                  COMMENT '文件大小(字节)',
  file_time     DATETIME       DEFAULT NULL               COMMENT '文件时间戳',
  uploaded_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  sync_status   VARCHAR(32)    NOT NULL DEFAULT '待同步'    COMMENT '同步状态: 待同步/同步中/已完成/失败',
  synced_at     DATETIME       DEFAULT NULL               COMMENT '同步完成时间',
  message       VARCHAR(1000)  DEFAULT NULL               COMMENT '同步结果信息',
  INDEX idx_excel_sync_status (sync_status),
  INDEX idx_excel_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Excel暂存文件表';

-- ------------------------------------------------------------
-- 表 19: biz_excel_sync_log — Excel同步日志表
-- 说明: 记录每次Excel同步操作的结果统计
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS biz_excel_sync_log (
  id             BIGINT         PRIMARY KEY AUTO_INCREMENT COMMENT '日志ID',
  file_name      VARCHAR(255)   NOT NULL                   COMMENT '文件名',
  file_path      VARCHAR(500)   NOT NULL                   COMMENT '文件路径',
  started_at     DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '同步开始时间',
  finished_at    DATETIME       DEFAULT NULL               COMMENT '同步完成时间',
  status         VARCHAR(32)    NOT NULL DEFAULT '运行中'    COMMENT '同步状态: 运行中/已完成/失败',
  total_rows     INT            DEFAULT 0                  COMMENT '总行数',
  inserted_rows  INT            DEFAULT 0                  COMMENT '新增行数',
  updated_rows   INT            DEFAULT 0                  COMMENT '更新行数',
  skipped_rows   INT            DEFAULT 0                  COMMENT '跳过行数',
  failed_rows    INT            DEFAULT 0                  COMMENT '失败行数',
  message        VARCHAR(2000)  DEFAULT NULL               COMMENT '同步结果信息',
  INDEX idx_sync_log_file (file_name),
  INDEX idx_sync_log_started (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='Excel同步日志表';

-- ============================================================
-- 数据字典文件结束
-- 共 19 张表，覆盖 11 个业务模块
-- 导入 Navicat Data Modeler 3 步骤:
--   1. 打开 Navicat Data Modeler 3
--   2. File → Import → SQL File
--   3. 选择本文件
--   4. 导入后自动生成 ER 图
-- ============================================================
