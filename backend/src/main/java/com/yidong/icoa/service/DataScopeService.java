package com.yidong.icoa.service;

import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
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
        for (String table : new String[]{"biz_project", "biz_paper_tracking", "biz_certification", "biz_operator_patent", "biz_contract", "biz_opportunity"}) {
            addColumn(table, "created_by", "bigint default null");
            addColumn(table, "created_by_name", "varchar(100) default null");
        }
        addColumn("biz_project", "source_opportunity_id", "bigint default null");
        addColumn("biz_contract", "source_opportunity_id", "bigint default null");
        seedRoles();
        seedUsers();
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
        String role = String.valueOf(user.getOrDefault("role_code", ""));
        return "admin".equals(role) || "ops_manager".equals(role);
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
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values('ai:chat','AI 助手','button','dashboard:view','POST:/api/ai/**',15,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission
                set perm_name='AI 助手', perm_type='button', parent_code='dashboard:view', path_pattern='POST:/api/ai/**', sort_no=15, status='enabled'
                where perm_code='ai:chat'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role(role_code, role_name, role_desc, status)
                values
                ('ops_manager','运营主管','查看全部运营数据并维护业务记录','enabled'),
                ('ops_staff','运营专员','仅查看和维护本人登记的业务记录','enabled')
                """);
        jdbcTemplate.update("update sys_role set role_name='运营主管', role_desc='查看全部运营数据并维护业务记录', status='enabled' where role_code='ops_manager'");
        jdbcTemplate.update("update sys_role set role_name='运营专员', role_desc='仅查看和维护本人登记的业务记录', status='enabled' where role_code='ops_staff'");
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'ops_manager', perm_code from sys_permission
                where perm_code not like 'system:%'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'ops_staff', perm_code from sys_permission
                where perm_code not like 'system:%' and perm_code <> 'projects:sync'
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='GET:/api/excel-staging/**;POST:/api/excel-staging/**'
                where perm_code='projects:sync'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('ops_manager','dashboard:view'),
                ('ops_staff','dashboard:view'),
                ('ops_manager','projects:view'),
                ('ops_staff','projects:view'),
                ('ops_manager','ai:chat')
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where perm_code='ai:chat' and role_code <> 'ops_manager'
                """);
    }

    private void seedUsers() {
        upsertUser("weishijie", "魏世杰", "ops_manager");
        upsertUser("chenyuxuan", "陈宇轩", "ops_staff");
        upsertUser("linwenhao", "林文浩", "ops_staff");
        upsertUser("zhaojiaming", "赵嘉明", "ops_staff");
        upsertUser("liyutong", "李雨桐", "ops_staff");
        upsertUser("zhangsiqi", "张思琪", "ops_staff");
        upsertUser("wangruoxi", "王若曦", "ops_staff");
    }

    private void upsertUser(String username, String realName, String roleCode) {
        Integer count = jdbcTemplate.queryForObject("select count(*) from sys_user where username=?", Integer.class, username);
        if (count == null || count == 0) {
            String hashedPassword = PasswordUtil.encode("123456");
            jdbcTemplate.update("""
                    insert into sys_user(username, password, real_name, role_code, status)
                    values(?, ?, ?, ?, 'enabled')
                    """, username, hashedPassword, realName, roleCode);
        } else {
            jdbcTemplate.update("update sys_user set real_name=?, role_code=?, status='enabled' where username=?", realName, roleCode, username);
        }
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
