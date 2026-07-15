package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public AnnouncementController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_announcement (
                  id bigint primary key auto_increment,
                  title varchar(200) not null,
                  publish_scope varchar(200) default null,
                  publisher varchar(100) default null,
                  publish_date date default null,
                  expire_date date default null,
                  status varchar(32) not null default '草稿',
                  pinned tinyint not null default 0,
                  summary text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_announcement_status (status),
                  index idx_announcement_pinned (pinned),
                  index idx_announcement_publish_date (publish_date)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission (perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('announcements:view','信息发布','menu',null,'GET:/api/announcements/**',67,'enabled'),
                ('announcements:write','信息发布维护','button','announcements:view','POST:/api/announcements/**;PUT:/api/announcements/**;DELETE:/api/announcements/**',68,'enabled')
                """);
        jdbcTemplate.update("update sys_permission set perm_name='信息发布' where perm_code='announcements:view'");
        jdbcTemplate.update("update sys_permission set perm_name='信息发布维护' where perm_code='announcements:write'");
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'system_admin', perm_code from sys_permission where perm_code in ('announcements:view','announcements:write')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('super_admin','announcements:view'),('super_admin','announcements:write'),
                ('operation_manager','announcements:view'),('operation_manager','announcements:write'),
                ('investment_manager','announcements:view'),
                ('sales_consultant','announcements:view'),
                ('investment_consultant','announcements:view')
                """);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list() {
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, title, publish_scope scope, publisher, publish_date publishDate,
                       expire_date expireDate, status, pinned, summary,
                       created_by createdBy, created_by_name createdByName, created_at createdAt, updated_at updatedAt
                from biz_announcement
                where deleted=0
                order by pinned desc, ifnull(publish_date, '1970-01-01') desc, updated_at desc
                limit 300
                """));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        jdbcTemplate.update("""
                insert into biz_announcement(title, publish_scope, publisher, publish_date, expire_date, status,
                  pinned, summary, created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?,?)
                """,
                required(p, "title"), val(p, "scope", "全员"), val(p, "publisher", dataScopeService.currentRealName(user)),
                dateOrToday(p.get("publishDate")), date(p.get("expireDate")), val(p, "status", "草稿"),
                bool(p.get("pinned")), val(p, "summary", ""),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        return ApiResponse.ok(null);
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p) {
        int updated = jdbcTemplate.update("""
                update biz_announcement set title=?, publish_scope=?, publisher=?, publish_date=?, expire_date=?,
                  status=?, pinned=?, summary=?
                where id=? and deleted=0
                """,
                required(p, "title"), val(p, "scope", "全员"), val(p, "publisher", ""),
                dateOrToday(p.get("publishDate")), date(p.get("expireDate")), val(p, "status", "草稿"),
                bool(p.get("pinned")), val(p, "summary", ""), id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id) {
        int updated = jdbcTemplate.update("update biz_announcement set deleted=1 where id=? and deleted=0", id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(null);
    }

    private String required(Map<String, Object> p, String key) {
        String value = val(p, key, "");
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private String val(Map<String, Object> p, String key, Object def) {
        Object value = p.get(key);
        return value == null || String.valueOf(value).isBlank() ? String.valueOf(def == null ? "" : def) : String.valueOf(value);
    }

    private Object date(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object dateOrToday(Object value) {
        return value == null || String.valueOf(value).isBlank() ? LocalDate.now().toString() : value;
    }

    private boolean bool(Object value) {
        if (value instanceof Boolean bool) return bool;
        if (value instanceof Number number) return number.intValue() != 0;
        return "true".equalsIgnoreCase(String.valueOf(value)) || "1".equals(String.valueOf(value));
    }
}
