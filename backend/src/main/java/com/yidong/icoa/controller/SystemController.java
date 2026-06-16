package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Set;

@RestController
@RequestMapping("/api/system")
public class SystemController {
    private static final Set<String> SYSTEM_ROLE_CODES = Set.of(
            "system_admin", "super_admin", "operation_manager", "sales_consultant"
    );
    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;
    private final DataScopeService dataScopeService;

    public SystemController(JdbcTemplate jdbcTemplate, AuthService authService, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping("/users")
    public ApiResponse<List<Map<String, Object>>> users(@RequestParam(defaultValue = "") String keyword) {
        String like = "%" + keyword + "%";
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select u.id,u.username,u.real_name,u.phone,u.email,
                       group_concat(distinct ur.role_code order by r.sort_no separator ',') role_codes,
                       group_concat(distinct r.role_name order by r.sort_no separator '、') role_names,
                       u.status,u.created_at,u.updated_at
                from sys_user u
                left join sys_user_role ur on ur.user_id=u.id
                left join sys_role r on r.role_code=ur.role_code
                where u.username like ? or u.real_name like ? or ifnull(u.phone,'') like ?
                group by u.id,u.username,u.real_name,u.phone,u.email,u.status,u.created_at,u.updated_at
                order by u.id desc
                """, like, like, like));
    }

    @PostMapping("/users")
    @Transactional
    public ApiResponse<Object> createUser(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可配置人员角色");
        String rawPassword = String.valueOf(p.getOrDefault("password", ""));
        if (rawPassword.isBlank()) {
            return ApiResponse.badRequest("初始密码不能为空");
        }
        if (authService.isBlockedPassword(rawPassword)) {
            return ApiResponse.badRequest("密码过弱，请使用至少8位且不在常见弱口令列表中的密码");
        }
        String hashedPassword = PasswordUtil.encode(rawPassword);
        List<String> roleCodes = roleCodes(p);
        String primaryRole = roleCodes.isEmpty() ? "sales_consultant" : roleCodes.get(0);
        jdbcTemplate.update("insert into sys_user(username,password,real_name,phone,email,role_code,status) values(?,?,?,?,?,?,?)",
                val(p, "username", ""), hashedPassword, val(p, "realName", ""), val(p, "phone", ""),
                val(p, "email", ""), primaryRole, val(p, "status", "enabled"));
        Long userId = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        saveUserRoles(userId, roleCodes, dataScopeService.currentUserId(dataScopeService.currentUser(request)));
        return ApiResponse.ok(null);
    }

    @PutMapping("/users/{id}")
    @Transactional
    public ApiResponse<Object> updateUser(@PathVariable Long id, @RequestBody Map<String, Object> p,
                                          HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可配置人员角色");
        if (isProtectedAdmin(id) && !"enabled".equals(val(p, "status", "enabled"))) {
            return ApiResponse.forbidden("系统管理员账号不能停用");
        }
        List<String> roleCodes = roleCodes(p);
        if (isProtectedAdmin(id) && !roleCodes.contains("system_admin")) roleCodes.add(0, "system_admin");
        String primaryRole = roleCodes.isEmpty() ? "sales_consultant" : roleCodes.get(0);
        jdbcTemplate.update("update sys_user set real_name=?,phone=?,email=?,role_code=?,status=? where id=?",
                val(p, "realName", ""), val(p, "phone", ""), val(p, "email", ""), primaryRole,
                val(p, "status", "enabled"), id);
        saveUserRoles(id, roleCodes, dataScopeService.currentUserId(dataScopeService.currentUser(request)));
        return ApiResponse.ok(null);
    }

    @PutMapping("/users/{id}/password")
    public ApiResponse<Object> resetPassword(@PathVariable Long id, @RequestBody Map<String, Object> p,
                                             HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可重置人员密码");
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

    @PutMapping("/users/{id}/toggle-status")
    public ApiResponse<Object> toggleUserStatus(@PathVariable Long id, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可操作");
        if (isProtectedAdmin(id)) return ApiResponse.forbidden("系统管理员账号不能禁用");
        String currentStatus = jdbcTemplate.queryForObject(
                "select status from sys_user where id=?", String.class, id);
        if (currentStatus == null) return ApiResponse.fail("用户不存在");
        String newStatus = "disabled".equals(currentStatus) ? "enabled" : "disabled";
        jdbcTemplate.update("update sys_user set status=? where id=?", newStatus, id);
        return ApiResponse.ok(Map.of("status", newStatus));
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public ApiResponse<Object> deleteUser(@PathVariable Long id, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可删除用户");
        if (isProtectedAdmin(id)) return ApiResponse.forbidden("系统管理员账号不能删除");
        jdbcTemplate.update("delete from sys_user_role where user_id=?", id);
        jdbcTemplate.update("delete from sys_user where id=?", id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/roles")
    public ApiResponse<List<Map<String, Object>>> roles() {
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select * from sys_role
                where status='enabled'
                  and role_code in ('system_admin','super_admin','operation_manager','sales_consultant')
                order by sort_no,id
                """));
    }

    @PostMapping("/roles")
    public ApiResponse<Object> createRole(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可维护角色");
        return ApiResponse.forbidden("系统已固定为四类预置角色，不允许新增");
    }

    @PutMapping("/roles/{id}")
    public ApiResponse<Object> updateRole(@PathVariable Long id, @RequestBody Map<String, Object> p,
                                          HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可维护角色");
        return ApiResponse.forbidden("预置角色由系统统一维护，不允许编辑");
    }

    @DeleteMapping("/roles/{id}")
    public ApiResponse<Object> deleteRole(@PathVariable Long id, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可维护角色");
        List<String> roleCodes = jdbcTemplate.queryForList("select role_code from sys_role where id=?", String.class, id);
        if (roleCodes.isEmpty()) return ApiResponse.badRequest("角色不存在");
        String roleCode = roleCodes.get(0);
        if (SYSTEM_ROLE_CODES.contains(roleCode)) return ApiResponse.forbidden("预置角色不能删除或停用");
        return ApiResponse.forbidden("系统不允许维护自定义角色");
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

    @DeleteMapping("/login-logs/{id}")
    public ApiResponse<Map<String, Object>> deleteLoginLog(@PathVariable Long id,
                                                           HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可以删除登录日志");
        ensureLoginLogTable();
        int deleted = jdbcTemplate.update("delete from sys_login_log where id=?", id);
        if (deleted == 0) return ApiResponse.badRequest("登录日志不存在或已被删除");
        auditLoginLogDelete(request, List.of(id), deleted);
        return ApiResponse.ok(Map.of("deleted", deleted));
    }

    @PostMapping("/login-logs/batch-delete")
    @Transactional
    public ApiResponse<Map<String, Object>> batchDeleteLoginLogs(@RequestBody Map<String, Object> body,
                                                                 HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可以删除登录日志");
        List<Long> ids = longIds(body.get("ids"));
        if (ids.isEmpty()) return ApiResponse.badRequest("请选择需要删除的登录日志");
        if (ids.size() > 300) return ApiResponse.badRequest("单次最多删除300条登录日志");
        ensureLoginLogTable();
        String placeholders = String.join(",", java.util.Collections.nCopies(ids.size(), "?"));
        int deleted = jdbcTemplate.update(
                "delete from sys_login_log where id in (" + placeholders + ")",
                ids.toArray());
        auditLoginLogDelete(request, ids, deleted);
        return ApiResponse.ok(Map.of("deleted", deleted));
    }

    @GetMapping("/roles/{roleCode}/permissions")
    public ApiResponse<List<String>> rolePermissions(@PathVariable String roleCode) {
        return ApiResponse.ok(jdbcTemplate.queryForList("select perm_code from sys_role_permission where role_code=?", String.class, roleCode));
    }

    @PutMapping("/roles/{roleCode}/permissions")
    @Transactional
    public ApiResponse<Object> saveRolePermissions(@PathVariable String roleCode, @RequestBody Map<String, Object> p,
                                                   HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可分配角色权限");
        return ApiResponse.forbidden("预置角色权限由系统统一维护，不允许手工修改");
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private boolean isSystemAdmin(HttpServletRequest request) {
        return authService.isSystemAdmin(dataScopeService.currentUser(request));
    }

    private boolean isProtectedAdmin(Long userId) {
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from sys_user where id=? and username='admin'", Integer.class, userId);
        return count != null && count > 0;
    }

    private List<String> roleCodes(Map<String, Object> p) {
        List<String> result = new ArrayList<>();
        Object raw = p.get("roleCodes");
        if (raw instanceof List<?> values) {
            for (Object value : values) {
                String code = String.valueOf(value).trim();
                if (SYSTEM_ROLE_CODES.contains(code) && !result.contains(code)) result.add(code);
            }
        }
        if (result.isEmpty()) {
            String legacy = String.valueOf(p.getOrDefault("roleCode", "")).trim();
            if (SYSTEM_ROLE_CODES.contains(legacy)) result.add(legacy);
        }
        if (result.isEmpty()) result.add("sales_consultant");
        return result;
    }

    private void saveUserRoles(Long userId, List<String> roleCodes, long assignedBy) {
        jdbcTemplate.update("delete from sys_user_role where user_id=?", userId);
        for (String roleCode : roleCodes) {
            jdbcTemplate.update("""
                    insert into sys_user_role(user_id,role_code,assigned_by)
                    select ?,?,? from sys_role where role_code=? and status='enabled'
                    """, userId, roleCode, assignedBy, roleCode);
        }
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

    private List<Long> longIds(Object raw) {
        List<Long> ids = new ArrayList<>();
        if (!(raw instanceof List<?> values)) return ids;
        for (Object value : values) {
            try {
                long id = Long.parseLong(String.valueOf(value));
                if (id > 0 && !ids.contains(id)) ids.add(id);
            } catch (Exception ignored) {
            }
        }
        return ids;
    }

    private void auditLoginLogDelete(HttpServletRequest request, List<Long> ids, int deleted) {
        try {
            Map<String, Object> currentUser = dataScopeService.currentUser(request);
            jdbcTemplate.update(
                    "insert into sys_audit_log(action, target_type, operator_id, operator_name, admin_id, admin_name, summary, result, ip_address, user_agent) values(?,?,?,?,?,?,?,?,?,?)",
                    "DELETE_LOGIN_LOG", "LOGIN_LOG",
                    currentUser.get("id"), currentUser.get("real_name"),
                    currentUser.get("id"), currentUser.get("real_name"),
                    String.format("删除登录日志 %d 条，记录ID：%s", deleted, ids),
                    "SUCCESS", request.getRemoteAddr(), request.getHeader("User-Agent"));
        } catch (Exception ignored) {
        }
    }

    // ======================== 数据备份专区 ========================

    @GetMapping("/backups")
    public ApiResponse<List<Map<String, Object>>> backupList(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) String reason,
            HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可访问数据备份专区");
        StringBuilder sql = new StringBuilder("""
                select backup_batch_id, ifnull(target_type,'REPORT') as target_type, count(*) as report_count, backup_reason,
                       group_concat(distinct report_name order by id separator '、') as report_names,
                       operator_name, admin_name,
                       sum(data_size) as total_size,
                       date_format(max(created_at), '%Y-%m-%d %H:%i') as created_at
                from report_backups
                where 1=1
                """);
        List<Object> params = new ArrayList<>();
        if (keyword != null && !keyword.isBlank()) {
            sql.append(" and (report_name like ? or backup_batch_id like ?)");
            String like = "%" + keyword + "%";
            params.add(like);
            params.add(like);
        }
        if (startDate != null && !startDate.isBlank()) {
            sql.append(" and created_at >= ?");
            params.add(startDate);
        }
        if (endDate != null && !endDate.isBlank()) {
            sql.append(" and created_at <= ?");
            params.add(endDate + " 23:59:59");
        }
        if (reason != null && !reason.isBlank()) {
            sql.append(" and backup_reason = ?");
            params.add(reason);
        }
        sql.append(" group by backup_batch_id, ifnull(target_type,'REPORT'), backup_reason, operator_name, admin_name order by max(created_at) desc, backup_batch_id desc limit 200");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), params.toArray()));
    }

    @GetMapping("/backups/{batchId}")
    public ApiResponse<List<Map<String, Object>>> backupDetail(@PathVariable String batchId, HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可访问数据备份");
        return ApiResponse.ok(jdbcTemplate.queryForList(
                "select id, report_id, report_name, report_data, data_size, ifnull(target_type,'REPORT') as target_type, date_format(created_at, '%Y-%m-%d %H:%i') as created_at from report_backups where backup_batch_id=? order by id",
                batchId));
    }

    @PostMapping("/backups/{batchId}/restore")
    public ApiResponse<Map<String, Object>> restoreBackup(@PathVariable String batchId,
                                                          @RequestBody Map<String, Object> body,
                                                          HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可恢复备份数据");
        String username = String.valueOf(body.getOrDefault("username", ""));
        String password = String.valueOf(body.getOrDefault("password", ""));
        if (username.isBlank() || password.isBlank()) return ApiResponse.badRequest("请输入管理员账号和密码确认操作");

        // 验证管理员凭据
        List<Map<String, Object>> adminRows = jdbcTemplate.queryForList(
                "select id, username, password, real_name, role_code from sys_user where username=? and status='enabled'", username);
        if (adminRows.isEmpty() || !com.yidong.icoa.util.PasswordUtil.matches(password, String.valueOf(adminRows.get(0).get("password")))) {
            return ApiResponse.fail("管理员账号或密码错误");
        }
        Map<String, Object> admin = adminRows.get(0);
        String role = String.valueOf(admin.get("role_code"));
        if (!"system_admin".equals(role) && !"admin".equals(String.valueOf(admin.get("username")))) {
            return ApiResponse.fail("该账号不是系统管理员");
        }

        List<Map<String, Object>> backups = jdbcTemplate.queryForList(
                "select * from report_backups where backup_batch_id=?", batchId);
        if (backups.isEmpty()) return ApiResponse.badRequest("备份批次不存在");

        int restored = 0;
        com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        for (Map<String, Object> backup : backups) {
            try {
                String reportJson = String.valueOf(backup.get("report_data"));
                @SuppressWarnings("unchecked")
                Map<String, Object> reportData = mapper.readValue(reportJson, Map.class);
                String targetType = String.valueOf(backup.getOrDefault("target_type", "REPORT"));
                if ("ANNUAL_REVIEW".equals(targetType)) {
                    jdbcTemplate.update("""
                            replace into biz_annual_review_import(
                              id,batch_id,sheet_name,row_num,seq,company,standard,subject,expiry_date,
                              review_action,contact,phone,content,body,remark,review_status,cell_colors,created_at
                            ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,now())
                            """,
                            number(reportData.get("id")),
                            String.valueOf(reportData.getOrDefault("batch_id", "RESTORE-" + batchId)),
                            reportData.get("sheet_name"),
                            number(reportData.get("row_num")),
                            reportData.get("seq"),
                            reportData.get("company"),
                            reportData.get("standard"),
                            reportData.get("subject"),
                            reportData.get("expiry_date"),
                            reportData.get("review_action"),
                            reportData.get("contact"),
                            reportData.get("phone"),
                            reportData.get("content"),
                            reportData.get("body"),
                            reportData.get("remark"),
                            reportData.get("review_status"),
                            reportData.get("cell_colors"));
                    restored++;
                    continue;
                }
                String title = String.valueOf(reportData.get("title"));

                // 检查同名报表，避免冲突
                Long exists = jdbcTemplate.queryForObject(
                        "select count(*) from biz_operation_report where title=? and deleted=0", Long.class, title);
                if (exists != null && exists > 0) {
                    title = title + "(已恢复)";
                }

                // 提取原始字段
                String finalTitle = title;
                String reportType = String.valueOf(reportData.getOrDefault("report_type", "工作周报"));
                String period = String.valueOf(reportData.getOrDefault("period_label", ""));
                String content = String.valueOf(reportData.getOrDefault("content", ""));
                String scope = String.valueOf(reportData.getOrDefault("report_scope", ""));
                String status = String.valueOf(reportData.getOrDefault("status", "草稿"));
                Object ownerId = reportData.getOrDefault("owner_id", 0);
                String ownerName = String.valueOf(reportData.getOrDefault("owner_name", "公司"));

                jdbcTemplate.update(
                        "insert into biz_operation_report(title, report_type, period_label, report_scope, content, status, owner_id, owner_name, generated_at, generated_by, generated_by_name) values(?,?,?,?,?,?,?,?, now(), ?, ?)",
                        finalTitle, reportType, period, scope, content, status, ownerId, ownerName,
                        admin.get("id"), admin.get("real_name"));
                restored++;
            } catch (Exception e) {
                // skip individual failures
            }
        }

        // 记录审计日志
        try {
            jdbcTemplate.update(
                    "insert into sys_audit_log(action, target_type, backup_batch_id, operator_id, operator_name, admin_id, admin_name, summary, result, ip_address, user_agent) values(?,?,?,?,?,?,?,?,?,?,?)",
                    "RESTORE_BACKUP", "BACKUP", batchId,
                    dataScopeService.currentUser(request).get("id"),
                    dataScopeService.currentUser(request).get("real_name"),
                    admin.get("id"), admin.get("real_name"),
                    String.format("恢复备份批次 %s，共 %d 条", batchId, restored),
                    "SUCCESS",
                    request.getRemoteAddr(), request.getHeader("User-Agent"));
        } catch (Exception ignored) {}

        return ApiResponse.ok(Map.of("restored", restored));
    }

    @DeleteMapping("/backups/{batchId}")
    public ApiResponse<Map<String, Object>> purgeBackup(@PathVariable String batchId,
                                                        @RequestParam String confirmToken,
                                                        HttpServletRequest request) {
        if (!isSystemAdmin(request)) return ApiResponse.forbidden("仅系统管理员可彻底删除备份");
        if (confirmToken == null || confirmToken.isBlank()) return ApiResponse.badRequest("缺少验证令牌");

        // 校验令牌
        List<Map<String, Object>> tokenRows = jdbcTemplate.queryForList(
                "select * from admin_verify_tokens where token=? and used=0 and expires_at > now()", confirmToken);
        if (tokenRows.isEmpty()) {
            return ApiResponse.fail("验证令牌无效或已过期，请重新进行管理员验证");
        }
        Map<String, Object> tokenRow = tokenRows.get(0);
        Long adminId = Long.parseLong(String.valueOf(tokenRow.get("admin_id")));
        String adminName = String.valueOf(tokenRow.get("admin_name"));
        jdbcTemplate.update("update admin_verify_tokens set used=1 where token=?", confirmToken);

        int deleted = jdbcTemplate.update("delete from report_backups where backup_batch_id=?", batchId);

        // 审计日志
        try {
            jdbcTemplate.update(
                    "insert into sys_audit_log(action, target_type, backup_batch_id, operator_id, operator_name, admin_id, admin_name, summary, result, ip_address, user_agent) values(?,?,?,?,?,?,?,?,?,?,?)",
                    "PURGE_BACKUP", "BACKUP", batchId,
                    dataScopeService.currentUser(request).get("id"),
                    dataScopeService.currentUser(request).get("real_name"),
                    adminId, adminName,
                    String.format("彻底删除备份批次 %s，共 %d 条", batchId, deleted),
                    "SUCCESS",
                    request.getRemoteAddr(), request.getHeader("User-Agent"));
        } catch (Exception ignored) {}

        return ApiResponse.ok(Map.of("deleted", deleted));
    }

    private long number(Object value) {
        if (value == null) return 0L;
        if (value instanceof Number number) return number.longValue();
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (Exception e) {
            return 0L;
        }
    }
}
