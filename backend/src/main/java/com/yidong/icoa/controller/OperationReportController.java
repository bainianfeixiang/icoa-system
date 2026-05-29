package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class OperationReportController {
    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;

    public OperationReportController(JdbcTemplate jdbcTemplate, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
    }

    @PostConstruct
    public void init() {
        jdbcTemplate.execute("""
                create table if not exists biz_operation_report (
                  id bigint primary key auto_increment,
                  title varchar(255) not null,
                  report_type varchar(32) not null,
                  period_label varchar(100) not null,
                  report_scope varchar(100) default null,
                  content text,
                  status varchar(32) not null default '草稿',
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  unique key uk_report_title_active (title, deleted),
                  index idx_report_type (report_type),
                  index idx_report_owner (owner_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('reports:view','周报月报查看','menu',null,'GET:/api/reports/**',87),
                ('reports:write','周报月报维护','button','reports:view','POST:/api/reports/**;PUT:/api/reports/**;DELETE:/api/reports/**',88)
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) values('operator','reports:view'),('operator','reports:write'),('viewer','reports:view')");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'admin', perm_code from sys_permission where perm_code like 'reports:%'");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(required = false) String type) {
        if (type == null || type.isBlank()) {
            return ApiResponse.ok(jdbcTemplate.queryForList("""
                    select id, title, report_type as type, period_label as period, owner_name as owner, status,
                           date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                    from biz_operation_report
                    where deleted=0
                    order by updated_at desc
                    limit 300
                    """));
        }
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, title, report_type as type, period_label as period, owner_name as owner, status,
                       date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                from biz_operation_report
                where deleted=0 and report_type=?
                order by updated_at desc
                limit 300
                """, type));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.fail("未登录或登录已失效");
        String title = val(body, "title");
        Long exists = jdbcTemplate.queryForObject("select count(*) from biz_operation_report where deleted=0 and title=?", Long.class, title);
        if (exists != null && exists > 0) return ApiResponse.fail("本周期报告已存在，请在列表中编辑，避免重复提交");
        jdbcTemplate.update("""
                insert into biz_operation_report(title, report_type, period_label, report_scope, content, status, owner_id, owner_name)
                values(?,?,?,?,?,?,?,?)
                """, title, val(body, "type"), val(body, "period"), val(body, "scope"), val(body, "content"), val(body, "status", "草稿"),
                user.get("id"), user.get("real_name"));
        return ApiResponse.ok(Map.of("saved", true));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.fail("未登录或登录已失效");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select owner_id from biz_operation_report where id=? and deleted=0", id);
        if (rows.isEmpty()) return ApiResponse.fail("报告不存在或已删除");
        if (!canModify(user, rows.get(0))) return ApiResponse.fail("仅系统管理员或提交人可以修改报告");
        jdbcTemplate.update("""
                update biz_operation_report set title=?, report_type=?, period_label=?, content=?, status=? where id=?
                """, val(body, "title"), val(body, "type"), val(body, "period"), val(body, "content"), val(body, "status", "草稿"), id);
        return ApiResponse.ok(Map.of("updated", true));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.fail("未登录或登录已失效");
        if (!"admin".equals(String.valueOf(user.get("role_code")))) return ApiResponse.fail("仅系统管理员可以删除周报/月报");
        jdbcTemplate.update("update biz_operation_report set deleted=1 where id=?", id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    private boolean canModify(Map<String, Object> user, Map<String, Object> row) {
        return "admin".equals(String.valueOf(user.get("role_code")))
                || String.valueOf(user.get("id")).equals(String.valueOf(row.get("owner_id")));
    }

    private Map<String, Object> currentUser(HttpServletRequest request) {
        String auth = request.getHeader("Authorization");
        if (auth == null || !auth.startsWith("Bearer ")) return null;
        return authService.userByToken(auth.substring(7));
    }

    private String val(Map<String, Object> body, String key) {
        return val(body, key, "");
    }

    private String val(Map<String, Object> body, String key, String fallback) {
        Object value = body.get(key);
        return value == null ? fallback : String.valueOf(value);
    }
}
