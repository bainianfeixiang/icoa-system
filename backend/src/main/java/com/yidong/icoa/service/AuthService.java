package com.yidong.icoa.service;

import com.yidong.icoa.util.JwtUtil;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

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
        Long userId = Long.valueOf(String.valueOf(user.get("id")));
        String sessionId = UUID.randomUUID().toString().replace("-", "");
        String token = jwtUtil.createToken(userId, username, sessionId);
        replaceActiveSession(userId, username, sessionId, token, request);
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
        Long userId = jwtUtil.getUserId(token);
        String sessionId = jwtUtil.getSessionId(token);
        if (username == null || userId == null || sessionId == null || !isActiveSession(userId, sessionId, token)) return null;
        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "select id, username, real_name, role_code, status from sys_user where id=? and username=? and status='enabled'",
                userId, username
        );
        if (users.isEmpty()) return null;
        Map<String, Object> user = users.get(0);
        List<String> roleCodes = roleCodes(Long.valueOf(String.valueOf(user.get("id"))));
        user.put("role_codes", roleCodes);
        user.put("role_code", primaryRoleCode(roleCodes, String.valueOf(user.get("role_code"))));
        return user;
    }

    public void logout(String token) {
        Long userId = jwtUtil.getUserId(token);
        String sessionId = jwtUtil.getSessionId(token);
        if (userId == null || sessionId == null) return;
        try {
            ensureSessionTable();
            jdbcTemplate.update(
                    "update sys_user_session set status='LOGOUT', updated_at=now() where user_id=? and session_id=? and status='ACTIVE'",
                    userId, sessionId
            );
        } catch (Exception ignored) {
        }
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
        String username = String.valueOf(user.get("username"));
        if (("admin".equals(username) || "system_admin".equals(username))
                && "system_admin".equals(roleCode)) return true;
        return roleCodes(Long.valueOf(String.valueOf(user.get("id")))).contains(roleCode);
    }

    public boolean isSystemAdmin(Map<String, Object> user) {
        if (user == null) return false;
        String username = String.valueOf(user.get("username"));
        return "admin".equals(username)
                || "system_admin".equals(username)
                || hasRole(user, "system_admin")
                || hasRole(user, "admin");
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

    private void replaceActiveSession(Long userId, String username, String sessionId, String token, HttpServletRequest request) {
        ensureSessionTable();
        jdbcTemplate.update(
                "update sys_user_session set status='KICKED', updated_at=now() where user_id=? and status='ACTIVE'",
                userId
        );
        jdbcTemplate.update("""
                insert into sys_user_session(
                  user_id, username, session_id, token_hash, login_ip, user_agent,
                  login_time, last_seen_at, expires_at, status, updated_at
                ) values(?,?,?,?,?,?,now(),now(),date_add(now(), interval 24 hour),'ACTIVE',now())
                """,
                userId,
                username == null ? "" : username,
                sessionId,
                sha256(token),
                clientIp(request),
                header(request, "User-Agent")
        );
    }

    private boolean isActiveSession(Long userId, String sessionId, String token) {
        try {
            ensureSessionTable();
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                    select id
                    from sys_user_session
                    where user_id=? and session_id=? and token_hash=? and status='ACTIVE' and expires_at > now()
                    limit 1
                    """, userId, sessionId, sha256(token));
            if (rows.isEmpty()) return false;
            jdbcTemplate.update("update sys_user_session set last_seen_at=now(), updated_at=now() where id=?", rows.get(0).get("id"));
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void ensureSessionTable() {
        jdbcTemplate.execute("""
                create table if not exists sys_user_session (
                  id bigint primary key auto_increment,
                  user_id bigint not null,
                  username varchar(64) not null,
                  session_id varchar(64) not null,
                  token_hash varchar(64) not null,
                  login_ip varchar(64) default null,
                  user_agent varchar(500) default null,
                  login_time datetime not null default current_timestamp,
                  last_seen_at datetime default null,
                  expires_at datetime not null,
                  status varchar(16) not null default 'ACTIVE',
                  updated_at datetime not null default current_timestamp,
                  unique index uk_session_id (session_id),
                  index idx_user_status (user_id, status),
                  index idx_expires_at (expires_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    private String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(String.valueOf(value).getBytes(StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder();
            for (byte item : digest) {
                builder.append(String.format("%02x", item));
            }
            return builder.toString();
        } catch (Exception e) {
            throw new IllegalStateException("token hash failed", e);
        }
    }

    private String clientIp(HttpServletRequest request) {
        String[] names = {"X-Forwarded-For", "X-Real-IP", "CF-Connecting-IP"};
        for (String name : names) {
            String raw = header(request, name);
            if (!raw.isBlank()) {
                for (String part : raw.split(",")) {
                    String ip = part.trim();
                    if (!ip.isBlank() && !"unknown".equalsIgnoreCase(ip)) {
                        return ip;
                    }
                }
            }
        }
        String remote = request == null ? "" : request.getRemoteAddr();
        return remote == null || remote.isBlank() ? "" : remote;
    }

    private String header(HttpServletRequest request, String name) {
        String value = request == null ? "" : request.getHeader(name);
        return value == null ? "" : value.trim();
    }
}
