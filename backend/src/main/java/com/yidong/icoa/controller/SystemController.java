package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.HashMap;

@RestController
@RequestMapping("/api/system")
public class SystemController {
    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;

    public SystemController(JdbcTemplate jdbcTemplate, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
    }

    @GetMapping("/users")
    public ApiResponse<List<Map<String, Object>>> users(@RequestParam(defaultValue = "") String keyword) {
        String like = "%" + keyword + "%";
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select u.id,u.username,u.real_name,u.phone,u.email,u.role_code,r.role_name,u.status,u.created_at,u.updated_at
                from sys_user u left join sys_role r on r.role_code=u.role_code
                where u.username like ? or u.real_name like ? or ifnull(u.phone,'') like ?
                order by u.id desc
                """, like, like, like));
    }

    @PostMapping("/users")
    public ApiResponse<Object> createUser(@RequestBody Map<String, Object> p) {
        String rawPassword = String.valueOf(p.getOrDefault("password", ""));
        if (rawPassword.isBlank()) {
            return ApiResponse.badRequest("初始密码不能为空");
        }
        if (authService.isBlockedPassword(rawPassword)) {
            return ApiResponse.badRequest("密码过弱，请使用至少8位且不在常见弱口令列表中的密码");
        }
        String hashedPassword = PasswordUtil.encode(rawPassword);
        jdbcTemplate.update("insert into sys_user(username,password,real_name,phone,email,role_code,status) values(?,?,?,?,?,?,?)",
                val(p, "username", ""), hashedPassword, val(p, "realName", ""), val(p, "phone", ""), val(p, "email", ""), val(p, "roleCode", "viewer"), val(p, "status", "enabled"));
        return ApiResponse.ok(null);
    }

    @PutMapping("/users/{id}")
    public ApiResponse<Object> updateUser(@PathVariable Long id, @RequestBody Map<String, Object> p) {
        jdbcTemplate.update("update sys_user set real_name=?,phone=?,email=?,role_code=?,status=? where id=?",
                val(p, "realName", ""), val(p, "phone", ""), val(p, "email", ""), val(p, "roleCode", "viewer"), val(p, "status", "enabled"), id);
        return ApiResponse.ok(null);
    }

    @PutMapping("/users/{id}/password")
    public ApiResponse<Object> resetPassword(@PathVariable Long id, @RequestBody Map<String, Object> p) {
        String newPassword = String.valueOf(p.getOrDefault("password", ""));
        if (newPassword.isBlank()) {
            return ApiResponse.fail("密码不能为空");
        }
        if (authService.isBlockedPassword(newPassword)) {
            return ApiResponse.badRequest("密码过弱，请使用至少8位且不在常见弱口令列表中的密码");
        }
        String hashedPassword = PasswordUtil.encode(newPassword);
        jdbcTemplate.update("update sys_user set password=? where id=?", hashedPassword, id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/users/{id}")
    public ApiResponse<Object> deleteUser(@PathVariable Long id) {
        jdbcTemplate.update("update sys_user set status='disabled' where id=?", id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/roles")
    public ApiResponse<List<Map<String, Object>>> roles() {
        return ApiResponse.ok(jdbcTemplate.queryForList("select * from sys_role order by id"));
    }

    @PostMapping("/roles")
    public ApiResponse<Object> createRole(@RequestBody Map<String, Object> p) {
        jdbcTemplate.update("insert into sys_role(role_code,role_name,role_desc,status) values(?,?,?,?)",
                val(p, "roleCode", ""), val(p, "roleName", ""), val(p, "roleDesc", ""), val(p, "status", "enabled"));
        return ApiResponse.ok(null);
    }

    @PutMapping("/roles/{id}")
    public ApiResponse<Object> updateRole(@PathVariable Long id, @RequestBody Map<String, Object> p) {
        jdbcTemplate.update("update sys_role set role_name=?,role_desc=?,status=? where id=?",
                val(p, "roleName", ""), val(p, "roleDesc", ""), val(p, "status", "enabled"), id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/roles/{id}")
    public ApiResponse<Object> deleteRole(@PathVariable Long id) {
        jdbcTemplate.update("update sys_role set status='disabled' where id=?", id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/permissions")
    public ApiResponse<List<Map<String, Object>>> permissions() {
        return ApiResponse.ok(jdbcTemplate.queryForList("select * from sys_permission order by sort_no,id"));
    }

    @GetMapping("/login-logs")
    public ApiResponse<?> loginLogs(@RequestParam(defaultValue = "") String keyword,
                                    @RequestParam(defaultValue = "") String status,
                                    @RequestParam(defaultValue = "") String deviceType,
                                    @RequestParam(required = false) Integer page,
                                    @RequestParam(required = false) Integer pageSize) {
        ensureLoginLogTable();
        boolean paged = page != null || pageSize != null;
        int currentPage = Math.max(1, page == null ? 1 : page);
        int currentPageSize = Math.min(100, Math.max(10, pageSize == null ? 20 : pageSize));
        int offset = (currentPage - 1) * currentPageSize;
        String like = "%" + keyword + "%";
        String statusLike = status == null || status.isBlank() ? "%" : status;
        String deviceLike = deviceType == null || deviceType.isBlank() ? "%" : deviceType;
        if (!paged) {
            List<Map<String, Object>> records = jdbcTemplate.queryForList("""
                    select id,user_id,username,real_name,role_code,login_ip,login_location,login_time,
                           login_status,fail_reason,device_type,browser,user_agent
                    from sys_login_log
                    where (ifnull(username,'') like ? or ifnull(real_name,'') like ? or ifnull(login_ip,'') like ?)
                      and login_status like ?
                      and device_type like ?
                    order by login_time desc, id desc
                    limit 300
                    """, like, like, like, statusLike, deviceLike);
            return ApiResponse.ok(records);
        }
        Long total = jdbcTemplate.queryForObject("""
                select count(*)
                from sys_login_log
                where (ifnull(username,'') like ? or ifnull(real_name,'') like ? or ifnull(login_ip,'') like ?)
                  and login_status like ?
                  and device_type like ?
                """, Long.class, like, like, like, statusLike, deviceLike);
        List<Map<String, Object>> records = jdbcTemplate.queryForList("""
                select id,user_id,username,real_name,role_code,login_ip,login_location,login_time,
                       login_status,fail_reason,device_type,browser,user_agent
                from sys_login_log
                where (ifnull(username,'') like ? or ifnull(real_name,'') like ? or ifnull(login_ip,'') like ?)
                  and login_status like ?
                  and device_type like ?
                order by login_time desc, id desc
                limit ? offset ?
                """, like, like, like, statusLike, deviceLike, currentPageSize, offset);
        Map<String, Object> result = new HashMap<>();
        result.put("records", records);
        result.put("total", total == null ? 0 : total);
        result.put("page", currentPage);
        result.put("pageSize", currentPageSize);
        return ApiResponse.ok(result);
    }

    @GetMapping("/roles/{roleCode}/permissions")
    public ApiResponse<List<String>> rolePermissions(@PathVariable String roleCode) {
        return ApiResponse.ok(jdbcTemplate.queryForList("select perm_code from sys_role_permission where role_code=?", String.class, roleCode));
    }

    @PutMapping("/roles/{roleCode}/permissions")
    public ApiResponse<Object> saveRolePermissions(@PathVariable String roleCode, @RequestBody Map<String, Object> p) {
        jdbcTemplate.update("delete from sys_role_permission where role_code=?", roleCode);
        Object raw = p.get("permissions");
        if (raw instanceof List<?> permissions) {
            for (Object permission : permissions) {
                jdbcTemplate.update("insert ignore into sys_role_permission(role_code,perm_code) values(?,?)", roleCode, String.valueOf(permission));
            }
        }
        return ApiResponse.ok(null);
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private void ensureLoginLogTable() {
        jdbcTemplate.execute("""
                create table if not exists sys_login_log (
                  id bigint primary key auto_increment,
                  user_id bigint default null,
                  username varchar(64) default null,
                  real_name varchar(64) default null,
                  role_code varchar(64) default null,
                  login_ip varchar(64) not null,
                  login_location varchar(200) default null,
                  login_time datetime not null default current_timestamp,
                  login_status varchar(16) not null,
                  fail_reason varchar(200) default null,
                  device_type varchar(32) default null,
                  browser varchar(100) default null,
                  user_agent varchar(500) default null,
                  index idx_login_time (login_time),
                  index idx_login_user (username),
                  index idx_login_ip (login_ip),
                  index idx_login_status (login_status)
                ) engine=InnoDB default charset=utf8mb4
                """);
    }
}
