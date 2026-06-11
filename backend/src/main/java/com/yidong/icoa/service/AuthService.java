package com.yidong.icoa.service;

import com.yidong.icoa.util.JwtUtil;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class AuthService {
    private static final Set<String> BLOCKED_PASSWORDS = Set.of(
            "123456", "12345678", "admin", "admin123", "password", "qwerty", "111111"
    );

    private final JdbcTemplate jdbcTemplate;
    private final JwtUtil jwtUtil;
    private final LoginLogService loginLogService;

    public AuthService(JdbcTemplate jdbcTemplate, JwtUtil jwtUtil, LoginLogService loginLogService) {
        this.jdbcTemplate = jdbcTemplate;
        this.jwtUtil = jwtUtil;
        this.loginLogService = loginLogService;
    }

    public Map<String, Object> login(String username, String password, HttpServletRequest request) {
        if (isBlockedPassword(password)) {
            loginLogService.record(username, findUser(username), "失败", "弱口令已被拦截", request);
            throw new RuntimeException("当前密码过弱，请联系管理员重置密码");
        }
        Map<String, Object> user;
        try {
            user = jdbcTemplate.queryForMap(
                "select id, username, password, real_name, role_code, phone, email, status from sys_user where username=? and status='enabled'",
                username
            );
        } catch (Exception e) {
            loginLogService.record(username, findUser(username), "失败", "用户名或密码错误", request);
            throw new RuntimeException("用户名或密码错误");
        }

        String storedPassword = String.valueOf(user.get("password"));
        if (!PasswordUtil.matches(password, storedPassword)) {
            loginLogService.record(username, user, "失败", "用户名或密码错误", request);
            throw new RuntimeException("用户名或密码错误");
        }

        user.remove("password");
        String token = jwtUtil.createToken(
            Long.valueOf(String.valueOf(user.get("id"))),
            username
        );
        List<String> roleCodes = roleCodes(Long.valueOf(String.valueOf(user.get("id"))));
        List<String> permissions = permissions(user);
        user.put("role_codes", roleCodes);
        user.put("role_code", primaryRoleCode(roleCodes, String.valueOf(user.get("role_code"))));
        Map<String, Object> result = new HashMap<>();
        result.put("token", token);
        result.put("user", user);
        result.put("permissions", permissions);
        loginLogService.record(username, user, "成功", "", request);
        return result;
    }

    public boolean isBlockedPassword(String password) {
        if (password == null) return true;
        String normalized = password.trim().toLowerCase();
        return normalized.length() < 8 || BLOCKED_PASSWORDS.contains(normalized);
    }

    public Map<String, Object> userByToken(String token) {
        String username = jwtUtil.getUsername(token);
        if (username == null) return null;
        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "select id, username, real_name, role_code, status from sys_user where username=? and status='enabled'",
                username
        );
        if (users.isEmpty()) return null;
        Map<String, Object> user = users.get(0);
        List<String> roleCodes = roleCodes(Long.valueOf(String.valueOf(user.get("id"))));
        user.put("role_codes", roleCodes);
        user.put("role_code", primaryRoleCode(roleCodes, String.valueOf(user.get("role_code"))));
        return user;
    }

    public boolean hasPermission(Map<String, Object> user, String method, String uri) {
        if (isSystemAdmin(user)) return true;
        String normalizedUri = uri == null ? "" : uri;
        int apiIndex = normalizedUri.indexOf("/api/");
        if (apiIndex >= 0) {
            normalizedUri = normalizedUri.substring(apiIndex);
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                """
                select distinct p.path_pattern
                from sys_permission p
                join sys_role_permission rp on rp.perm_code=p.perm_code
                join sys_user_role ur on ur.role_code=rp.role_code
                where ur.user_id=? and p.status='enabled'
                """,
                user.get("id")
        );
        for (Map<String, Object> row : rows) {
            String patterns = String.valueOf(row.get("path_pattern"));
            if (patterns == null || patterns.isBlank() || "null".equals(patterns)) continue;
            for (String pattern : patterns.split(";")) {
                String[] parts = pattern.split(":", 2);
                if (parts.length != 2) continue;
                if (!parts[0].equalsIgnoreCase(method)) continue;
                String configuredPath = parts[1];
                boolean wildcard = configuredPath.endsWith("/**");
                String path = wildcard ? configuredPath.substring(0, configuredPath.length() - 3) : configuredPath;
                if ((wildcard && (normalizedUri.equals(path) || normalizedUri.startsWith(path + "/")))
                        || (!wildcard && normalizedUri.equals(path))) {
                    return true;
                }
            }
        }
        return false;
    }

    public List<String> permissions(Map<String, Object> user) {
        if (isSystemAdmin(user)) {
            return jdbcTemplate.queryForList("select perm_code from sys_permission where status='enabled'", String.class);
        }
        return new ArrayList<>(jdbcTemplate.queryForList("""
                select distinct rp.perm_code
                from sys_role_permission rp
                join sys_user_role ur on ur.role_code=rp.role_code
                join sys_permission p on p.perm_code=rp.perm_code and p.status='enabled'
                where ur.user_id=?
                order by rp.perm_code
                """, String.class, user.get("id")));
    }

    public List<String> roleCodes(Long userId) {
        if (userId == null) return List.of();
        return new ArrayList<>(new LinkedHashSet<>(jdbcTemplate.queryForList("""
                select ur.role_code
                from sys_user_role ur
                join sys_role r on r.role_code=ur.role_code and r.status='enabled'
                where ur.user_id=?
                order by r.sort_no, r.id
                """, String.class, userId)));
    }

    public boolean hasRole(Map<String, Object> user, String roleCode) {
        if (user == null || user.get("id") == null) return false;
        if ("admin".equals(String.valueOf(user.get("username"))) && "system_admin".equals(roleCode)) return true;
        return roleCodes(Long.valueOf(String.valueOf(user.get("id")))).contains(roleCode);
    }

    public boolean isSystemAdmin(Map<String, Object> user) {
        return user != null && ("admin".equals(String.valueOf(user.get("username")))
                || hasRole(user, "system_admin"));
    }

    private String primaryRoleCode(List<String> roleCodes, String fallback) {
        return roleCodes.isEmpty() ? fallback : roleCodes.get(0);
    }

    private Map<String, Object> findUser(String username) {
        try {
            List<Map<String, Object>> users = jdbcTemplate.queryForList(
                    "select id, username, real_name, role_code, status from sys_user where username=?",
                    username
            );
            return users.isEmpty() ? null : users.get(0);
        } catch (Exception e) {
            return null;
        }
    }
}
