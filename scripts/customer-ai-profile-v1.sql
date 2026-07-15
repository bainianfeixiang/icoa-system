create table if not exists biz_customer_ai_profile (
  id bigint primary key auto_increment,
  customer_id bigint not null,
  evidence_hash char(64) not null,
  source varchar(32) not null,
  status varchar(32) not null,
  model varchar(100) default null,
  prompt_version varchar(64) not null,
  profile_json longtext not null,
  error_message varchar(500) default null,
  created_by bigint default null,
  created_by_name varchar(100) default null,
  created_at datetime not null default current_timestamp,
  index idx_customer_ai_profile_customer(customer_id, id),
  index idx_customer_ai_profile_hash(customer_id, evidence_hash)
) engine=InnoDB default charset=utf8mb4;

create table if not exists biz_customer_ai_evidence (
  id bigint primary key auto_increment,
  profile_id bigint not null,
  evidence_code varchar(32) not null,
  source_type varchar(32) not null,
  content varchar(2000) not null,
  created_at datetime not null default current_timestamp,
  index idx_customer_ai_evidence_profile(profile_id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists biz_customer_ai_talk_track (
  id bigint primary key auto_increment,
  customer_id bigint not null,
  profile_id bigint default null,
  scene varchar(32) not null,
  tone varchar(64) default null,
  context_text varchar(1000) default null,
  source varchar(32) not null,
  model varchar(100) default null,
  content text not null,
  created_by bigint default null,
  created_by_name varchar(100) default null,
  created_at datetime not null default current_timestamp,
  index idx_customer_ai_talk_customer(customer_id, id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists biz_customer_ai_feedback (
  id bigint primary key auto_increment,
  customer_id bigint not null,
  target_type varchar(32) not null,
  target_id bigint default null,
  rating varchar(16) not null,
  comment varchar(1000) default null,
  final_content text default null,
  created_by bigint default null,
  created_by_name varchar(100) default null,
  created_at datetime not null default current_timestamp,
  index idx_customer_ai_feedback_customer(customer_id, id)
) engine=InnoDB default charset=utf8mb4;

create table if not exists biz_customer_ai_audit (
  id bigint primary key auto_increment,
  customer_id bigint not null,
  request_type varchar(32) not null,
  status varchar(32) not null,
  provider varchar(32) default null,
  model varchar(100) default null,
  latency_ms bigint not null default 0,
  prompt_tokens int not null default 0,
  completion_tokens int not null default 0,
  total_tokens int not null default 0,
  error_message varchar(500) default null,
  created_by bigint default null,
  created_at datetime not null default current_timestamp,
  index idx_customer_ai_audit_customer(customer_id, id)
) engine=InnoDB default charset=utf8mb4;

insert into sys_permission(perm_code,perm_name,perm_type,parent_code,path_pattern,sort_no,status)
values
('customer-ai:generate','生成智能客户画像和话术','button','crm:view',
 'POST:/api/crm/customer-ai/customers/**',106,'enabled'),
('customer-ai:feedback','提交智能画像反馈','button','crm:view',
 'POST:/api/crm/customer-ai/feedback',107,'enabled')
on duplicate key update perm_name=values(perm_name),parent_code=values(parent_code),
  path_pattern=values(path_pattern),status='enabled';

insert ignore into sys_role_permission(role_code,perm_code)
values
('system_admin','customer-ai:generate'),('system_admin','customer-ai:feedback'),
('super_admin','customer-ai:generate'),('super_admin','customer-ai:feedback'),
('operation_manager','customer-ai:generate'),('operation_manager','customer-ai:feedback'),
('sales_consultant','customer-ai:generate'),('sales_consultant','customer-ai:feedback');
