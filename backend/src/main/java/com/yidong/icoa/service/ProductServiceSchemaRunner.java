package com.yidong.icoa.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class ProductServiceSchemaRunner implements ApplicationRunner {
    private final JdbcTemplate jdbcTemplate;

    public ProductServiceSchemaRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureColumn("biz_project", "contract_order_no", "varchar(100) default null");
        ensureColumn("biz_project", "contract_order_name", "varchar(200) default null");
        ensureColumn("biz_project", "contract_order_amount", "decimal(12,2) default 0");
        ensureColumn("biz_project", "contract_order_date", "date default null");
        jdbcTemplate.execute("""
                create table if not exists biz_supplier (
                  id bigint primary key auto_increment,
                  supplier_name varchar(200) not null,
                  contact_name varchar(100) default null,
                  contact_phone varchar(64) default null,
                  supplier_type varchar(32) default '综合供应商',
                  status varchar(16) not null default '合作中',
                  remark varchar(1000) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_supplier_status (status),
                  index idx_supplier_name (supplier_name)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_product_service (
                  id bigint primary key auto_increment,
                  item_name varchar(200) not null,
                  item_type varchar(16) not null default '服务',
                  supplier_id bigint default null,
                  supplier_name varchar(200) default null,
                  spec_content varchar(500) default null,
                  unit varchar(32) default null,
                  reference_price decimal(12,2) default 0,
                  status varchar(16) not null default '启用',
                  remark varchar(1000) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_product_service_supplier (supplier_id),
                  index idx_product_service_status (status),
                  index idx_product_service_name (item_name)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('productService:view','产品及服务管理','menu',null,'GET:/api/product-services/**',24),
                ('productService:write','产品及服务维护','button','productService:view','POST:/api/product-services/**;PUT:/api/product-services/**;DELETE:/api/product-services/**',25)
                """);
        grantPermissionToRole("system_admin");
        grantPermissionToRole("super_admin");
        grantPermissionToRole("operation_manager");
    }

    private void grantPermissionToRole(String roleCode) {
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select ?, perm_code from sys_permission
                where perm_code in ('productService:view','productService:write')
                """, roleCode);
    }

    private void ensureColumn(String table, String column, String definition) {
        Long count = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema=database() and table_name=? and column_name=?
                """, Long.class, table, column);
        if (count == null || count == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }
}
