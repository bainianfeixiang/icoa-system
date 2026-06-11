package com.yidong.icoa.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@Service
public class DataScopeService {
    public static final String CURRENT_USER_ATTR = "currentUser";

    private final JdbcTemplate jdbcTemplate;

    public DataScopeService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void ensureSchemaAndRoles() {
        ensureRbacSchema();
        for (String table : new String[]{"biz_project", "biz_paper_tracking", "biz_certification", "biz_operator_patent", "biz_contract", "biz_opportunity"}) {
            addColumn(table, "created_by", "bigint default null");
            addColumn(table, "created_by_name", "varchar(100) default null");
        }
        addColumn("biz_project", "source_opportunity_id", "bigint default null");
        addColumn("biz_contract", "source_opportunity_id", "bigint default null");
        seedRoles();
        migrateLegacyRoleAssignments();
        removeObsoleteRoles();
    }

    public Map<String, Object> currentUser(HttpServletRequest request) {
        Object value = request.getAttribute(CURRENT_USER_ATTR);
        if (value instanceof Map<?, ?> map) {
            @SuppressWarnings("unchecked")
            Map<String, Object> user = (Map<String, Object>) map;
            return user;
        }
        return Map.of();
    }

    public boolean canViewAll(Map<String, Object> user) {
        if ("admin".equals(String.valueOf(user.getOrDefault("username", "")))) return true;
        List<String> roles = roleCodes(user);
        return roles.contains("system_admin") || roles.contains("super_admin")
                || roles.contains("operation_manager");
    }

    public String scopeCondition(Map<String, Object> user, String alias, boolean hasOwnerName) {
        if (canViewAll(user)) return "1=1";
        String prefix = alias == null || alias.isBlank() ? "" : alias + ".";
        long id = longValue(user.get("id"));
        String realName = quote(String.valueOf(user.getOrDefault("real_name", "")));
        if (hasOwnerName) {
            return "(" + prefix + "created_by=" + id + " or ifnull(" + prefix + "owner_name,'')=" + realName + ")";
        }
        return prefix + "created_by=" + id;
    }

    public long currentUserId(Map<String, Object> user) {
        return longValue(user.get("id"));
    }

    public String currentRealName(Map<String, Object> user) {
        return String.valueOf(user.getOrDefault("real_name", ""));
    }

    private void seedRoles() {
        jdbcTemplate.update("""
                insert ignore into sys_role(role_code, role_name, role_desc, status, data_scope, sort_no)
                values
                ('system_admin','系统管理员','系统根管理员，拥有全部权限','enabled','ALL',1),
                ('super_admin','业务管理员','管理全部业务，不包含系统管理','enabled','ALL',10),
                ('operation_manager','运营主管','管理全部运营业务','enabled','ALL',20),
                ('sales_consultant','销售顾问','仅管理本人名下的客户、商机和工作记录','enabled','SELF',30)
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('crm:view','客户管理查看','menu',null,'GET:/api/crm/**',100,'enabled'),
                ('crm:create','客户新增','button','crm:view','POST:/api/crm/customers',101,'enabled'),
                ('crm:update','客户修改','button','crm:view','PUT:/api/crm/customers/**',102,'enabled'),
                ('crm:delete','客户删除','button','crm:view','DELETE:/api/crm/customers/**',103,'enabled'),
                ('opportunities:create','商机新增','button','opportunities:view','POST:/api/opportunities',111,'enabled'),
                ('opportunities:update','商机修改','button','opportunities:view','PUT:/api/opportunities/**',112,'enabled'),
                ('opportunities:delete','商机删除','button','opportunities:view','DELETE:/api/opportunities/**',113,'enabled'),
                ('knowledge:view','知识管理查看','menu',null,'GET:/api/knowledge/**',120,'enabled'),
                ('knowledge:write','知识管理维护','button','knowledge:view','POST:/api/knowledge/**;DELETE:/api/knowledge/**',121,'enabled'),
                ('reports:view','周报查看','menu',null,'GET:/api/reports/**;GET:/api/operation-tracking/**',130,'enabled'),
                ('reports:create','周报新增','button','reports:view','POST:/api/reports;POST:/api/reports/work-daily/batch;POST:/api/operation-tracking;POST:/api/operation-tracking/work-daily/batch',131,'enabled'),
                ('reports:update','周报修改','button','reports:view','PUT:/api/reports/**;PUT:/api/operation-tracking/**',132,'enabled'),
                ('reports:delete','周报删除','button','reports:view','DELETE:/api/reports/**;DELETE:/api/operation-tracking/**',133,'enabled')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'system_admin', perm_code from sys_permission
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'super_admin', perm_code from sys_permission
                where perm_code not like 'system:%'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'operation_manager', perm_code from sys_permission where perm_code not like 'system:%'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'sales_consultant', perm_code from sys_permission
                where perm_code in ('dashboard:view','crm:view','crm:create','opportunities:view',
                  'opportunities:create','opportunities:update',
                  'operationTracking:view','operationTracking:write','operationTracking:export','knowledge:view')
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code='sales_consultant'
                  and perm_code in ('opportunities:delete','reports:view','reports:create','reports:update','reports:delete','reports:write','reports:export')
                """);
        jdbcTemplate.update("delete from sys_role_permission where role_code='super_admin' and perm_code like 'system:%'");
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values('ai:chat','AI 助手','button','dashboard:view','POST:/api/ai/**',15,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission
                set perm_name='AI 助手', perm_type='button', parent_code='dashboard:view', path_pattern='POST:/api/ai/**', sort_no=15, status='enabled'
                where perm_code='ai:chat'
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='GET:/api/excel-staging/**;POST:/api/excel-staging/**'
                where perm_code='projects:sync'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('operation_manager','dashboard:view'),
                ('operation_manager','projects:view'),
                ('operation_manager','ai:chat')
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where perm_code='ai:chat'
                  and role_code not in ('operation_manager','system_admin','super_admin')
                """);
    }

    private void migrateLegacyRoleAssignments() {
        jdbcTemplate.update("""
                insert into sys_role(role_code, role_name, role_desc, status, data_scope, sort_no)
                values
                ('system_admin','系统管理员','系统根管理员，拥有全部权限','enabled','ALL',1),
                ('super_admin','业务管理员','管理全部业务，不包含系统管理','enabled','ALL',10),
                ('operation_manager','运营主管','管理全部运营业务','enabled','ALL',20),
                ('sales_consultant','销售顾问','仅管理本人名下的客户、商机和工作记录','enabled','SELF',30)
                on duplicate key update
                  role_name=values(role_name),
                  role_desc=values(role_desc),
                  status='enabled',
                  data_scope=values(data_scope),
                  sort_no=values(sort_no)
                """);
        jdbcTemplate.update("""
                insert ignore into sys_user_role(user_id, role_code, assigned_by)
                select user_id,
                  case
                    when role_code='admin' then 'system_admin'
                    when role_code in ('operator','ops_manager','ops_staff','operations_manager','investment_manager') then 'operation_manager'
                    when role_code in ('viewer','staff','investment_consultant') then 'sales_consultant'
                    else role_code
                  end,
                  assigned_by
                from sys_user_role
                where role_code in ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff',
                  'investment_manager','investment_consultant')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_user_role(user_id, role_code)
                select id, 'system_admin' from sys_user where username='admin'
                """);
        jdbcTemplate.update("""
                update sys_user
                set role_code = case
                  when username='admin' then 'system_admin'
                  when role_code='admin' then 'system_admin'
                  when role_code in ('operator','ops_manager','ops_staff','operations_manager','investment_manager') then 'operation_manager'
                  when role_code in ('viewer','staff','investment_consultant') then 'sales_consultant'
                  else role_code
                end
                where username='admin'
                   or role_code in ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff',
                     'investment_manager','investment_consultant')
                """);
        jdbcTemplate.update("""
                delete from sys_user_role
                where role_code in ('admin','operator','ops_manager','ops_staff','operations_manager','viewer','staff',
                  'investment_manager','investment_consultant')
                """);
    }

    private void removeObsoleteRoles() {
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code not in ('system_admin','super_admin','operation_manager','sales_consultant')
                """);
        jdbcTemplate.update("""
                delete from sys_user_role
                where role_code not in ('system_admin','super_admin','operation_manager','sales_consultant')
                """);
        jdbcTemplate.update("""
                delete from sys_role
                where role_code not in ('system_admin','super_admin','operation_manager','sales_consultant')
                """);
        jdbcTemplate.update("""
                delete ur from sys_user_role ur
                join sys_user u on u.id=ur.user_id
                where u.username='admin' and ur.role_code<>'system_admin'
                """);
    }

    private void ensureRbacSchema() {
        addColumn("sys_role", "data_scope", "varchar(32) not null default 'SELF'");
        addColumn("sys_role", "sort_no", "int not null default 100");
        jdbcTemplate.execute("""
                create table if not exists sys_user_role (
                  id bigint primary key auto_increment,
                  user_id bigint not null,
                  role_code varchar(64) not null,
                  assigned_by bigint default null,
                  created_at datetime not null default current_timestamp,
                  unique key uk_user_role(user_id, role_code),
                  index idx_user_role_role(role_code)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_user_role(user_id, role_code)
                select id, role_code from sys_user where role_code is not null and role_code <> ''
                """);
        jdbcTemplate.update("""
                insert ignore into sys_user_role(user_id, role_code)
                select id, 'system_admin' from sys_user where username='admin'
                """);
    }

    private List<String> roleCodes(Map<String, Object> user) {
        if (user == null || user.get("id") == null) return List.of();
        return jdbcTemplate.queryForList("select role_code from sys_user_role where user_id=?",
                String.class, user.get("id"));
    }

    private void addColumn(String table, String column, String definition) {
        Integer tableExists = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.tables
                where table_schema = database() and table_name=?
                """, Integer.class, table);
        if (tableExists == null || tableExists == 0) return;
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.columns
                where table_schema = database() and table_name=? and column_name=?
                """, Integer.class, table, column);
        if (exists == null || exists == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }

    private long longValue(Object value) {
        if (value == null) return -1L;
        if (value instanceof Number number) return number.longValue();
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (Exception e) {
            return -1L;
        }
    }

    private String quote(String value) {
        return "'" + value.replace("'", "''") + "'";
    }
}
