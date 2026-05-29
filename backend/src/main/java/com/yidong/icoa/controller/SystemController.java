package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/system")
public class SystemController {
    private final JdbcTemplate jdbcTemplate;

    public SystemController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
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
            rawPassword = "123456";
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
}
