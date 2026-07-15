package com.yidong.icoa.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class AdministrationSchemaRunner implements ApplicationRunner {
    private final JdbcTemplate jdbcTemplate;

    public AdministrationSchemaRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        jdbcTemplate.execute("""
                create table if not exists biz_administration_request (
                  id bigint primary key auto_increment,
                  request_no varchar(40) not null,
                  category varchar(32) not null,
                  title varchar(200) not null,
                  applicant_id bigint not null,
                  applicant_name varchar(100) not null,
                  department varchar(100) default null,
                  apply_date date not null,
                  expected_date date default null,
                  amount decimal(14,2) not null default 0,
                  description varchar(2000) default null,
                  status varchar(32) not null default '待审批',
                  current_node varchar(64) not null default '部门审批',
                  handler_name varchar(100) default null,
                  related_biz_type varchar(32) default null,
                  related_biz_id bigint default null,
                  remark varchar(1000) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  unique key uk_administration_request_no(request_no),
                  index idx_administration_category(category),
                  index idx_administration_applicant(applicant_id),
                  index idx_administration_status(status),
                  index idx_administration_apply_date(apply_date)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('administration:view','行政管理查看','menu',null,'GET:/api/administration/**',145,'enabled'),
                ('administration:create','行政申请提交','button','administration:view','POST:/api/administration/requests',146,'enabled'),
                ('administration:manage','行政事项管理','button','administration:view','PUT:/api/administration/**;POST:/api/administration/requests/**;DELETE:/api/administration/**',147,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='POST:/api/administration/requests;PUT:/api/administration/requests/**'
                where perm_code='administration:create'
                """);
        for (String role : new String[]{"system_admin", "super_admin", "operation_manager"}) {
            jdbcTemplate.update("""
                    insert ignore into sys_role_permission(role_code, perm_code)
                    select ?, perm_code from sys_permission
                    where perm_code in ('administration:view','administration:create','administration:manage')
                    """, role);
        }
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'sales_consultant', perm_code from sys_permission
                where perm_code in ('administration:view','administration:create')
                """);
    }
}
