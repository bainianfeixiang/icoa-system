package com.yidong.icoa.service;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class PermissionRoleSyncRunner implements ApplicationRunner {
    private final JdbcTemplate jdbcTemplate;

    public PermissionRoleSyncRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'system_admin', perm_code from sys_permission where status='enabled'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'super_admin', perm_code from sys_permission
                where status='enabled' and perm_code not like 'system:%'
                """);
        jdbcTemplate.update("delete from sys_role_permission where role_code='super_admin' and perm_code like 'system:%'");
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'operation_manager', perm_code from sys_permission
                where status='enabled' and perm_code not like 'system:%'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'sales_consultant', perm_code from sys_permission
                where status='enabled' and perm_code in (
                  'dashboard:view','crm:view','crm:create','opportunities:view',
                  'opportunities:create','opportunities:update',
                  'operationTracking:view','operationTracking:write','operationTracking:export','knowledge:view'
                )
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code='sales_consultant'
                  and perm_code in ('opportunities:delete','reports:view','reports:create','reports:update','reports:delete','reports:write','reports:export')
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code not in ('system_admin','super_admin','operation_manager','sales_consultant')
                """);
        jdbcTemplate.update("""
                delete from sys_role
                where role_code not in ('system_admin','super_admin','operation_manager','sales_consultant')
                """);
    }
}
