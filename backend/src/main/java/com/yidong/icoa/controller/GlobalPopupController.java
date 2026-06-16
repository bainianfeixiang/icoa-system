package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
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
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/global-popups")
public class GlobalPopupController {
    private static final String TYPE = "global_popup";
    private static final DateTimeFormatter DB_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public GlobalPopupController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_global_popup (
                  id bigint primary key auto_increment,
                  title varchar(200) not null,
                  content text not null,
                  level varchar(32) not null default '普通',
                  receive_scope varchar(200) not null default '全员',
                  status varchar(32) not null default '草稿',
                  effective_at datetime default null,
                  expire_at datetime default null,
                  require_confirm tinyint not null default 1,
                  target_url varchar(255) default null,
                  published_at datetime default null,
                  stopped_at datetime default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_global_popup_status (status, deleted),
                  index idx_global_popup_effective (effective_at, expire_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_global_popup", "target_type", "varchar(32) not null default 'all'");
        addColumn("biz_global_popup", "target_role_codes", "varchar(1000) default null");
        addColumn("biz_global_popup", "target_department_names", "varchar(1000) default null");
        addColumn("biz_global_popup", "target_user_ids", "varchar(1000) default null");
        addColumn("biz_global_popup", "repeat_mode", "varchar(32) not null default 'once'");
        addColumn("biz_global_popup", "content_format", "varchar(32) not null default 'text'");
        addColumn("biz_global_popup", "attachment_name", "varchar(255) default null");
        addColumn("biz_global_popup", "attachment_url", "varchar(500) default null");
        addColumn("biz_global_popup", "attachment_type", "varchar(64) default null");
        addColumn("sys_user", "department_name", "varchar(100) default null");
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('globalPopup:view','全员弹窗提示','menu','announcements:view','GET:/api/global-popups/**',71,'enabled'),
                ('globalPopup:write','全员弹窗维护','button','globalPopup:view','POST:/api/global-popups/**;PUT:/api/global-popups/**;DELETE:/api/global-popups/**',72,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='GET:/api/global-popups/**', status='enabled'
                where perm_code='globalPopup:view'
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='POST:/api/global-popups/**;PUT:/api/global-popups/**;DELETE:/api/global-popups/**', status='enabled'
                where perm_code='globalPopup:write'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('system_admin','globalPopup:view'),('system_admin','globalPopup:write'),
                ('super_admin','globalPopup:view'),('super_admin','globalPopup:write'),
                ('business_admin','globalPopup:view'),('business_admin','globalPopup:write'),
                ('operation_manager','globalPopup:view'),('operation_manager','globalPopup:write')
                """);
    }

    @Scheduled(fixedDelay = 60000)
    public void publishDuePopups() {
        List<Map<String, Object>> dueRows = jdbcTemplate.queryForList("""
                select *
                from biz_global_popup
                where deleted=0 and status='待发布'
                  and (effective_at is null or effective_at<=now())
                  and (expire_at is null or expire_at>=now())
                order by effective_at, id
                limit 50
                """);
        for (Map<String, Object> row : dueRows) {
            deliverPopup(longValue(row.get("id")), row, null, false);
            jdbcTemplate.update("""
                    update biz_global_popup
                    set status='已发布', published_at=ifnull(published_at, now()), stopped_at=null
                    where id=? and deleted=0
                    """, row.get("id"));
        }
        List<Map<String, Object>> dailyRows = jdbcTemplate.queryForList("""
                select *
                from biz_global_popup
                where deleted=0 and status='已发布' and repeat_mode='daily'
                  and (effective_at is null or effective_at<=now())
                  and (expire_at is null or expire_at>=now())
                order by id
                limit 300
                """);
        for (Map<String, Object> row : dailyRows) {
            deliverPopup(longValue(row.get("id")), row, null, true);
        }
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to manage global popups");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select p.id, p.title, p.content, p.level, p.receive_scope receiveScope, p.status,
                       p.target_type targetType, p.target_role_codes targetRoleCodes,
                       p.target_department_names targetDepartmentNames, p.target_user_ids targetUserIds,
                       p.repeat_mode repeatMode, p.content_format contentFormat,
                       p.attachment_name attachmentName, p.attachment_url attachmentUrl, p.attachment_type attachmentType,
                       date_format(p.effective_at, '%Y-%m-%d %H:%i') effectiveAt,
                       date_format(p.expire_at, '%Y-%m-%d %H:%i') expireAt,
                       p.require_confirm requireConfirm, p.target_url targetUrl,
                       date_format(p.published_at, '%Y-%m-%d %H:%i') publishedAt,
                       p.created_by createdBy, p.created_by_name createdByName,
                       date_format(p.created_at, '%Y-%m-%d %H:%i') createdAt,
                       date_format(p.updated_at, '%Y-%m-%d %H:%i') updatedAt,
                       count(distinct n.receiver_id) totalRecipients,
                       count(distinct case when n.read_at is not null then n.receiver_id end) confirmedCount
                from biz_global_popup p
                left join biz_user_notification n on n.deleted=0 and n.notify_type=? and n.reminder_key like concat('global_popup:', p.id, ':%')
                where p.deleted=0
                group by p.id
                order by p.updated_at desc, p.id desc
                limit 300
                """, TYPE));
    }

    @GetMapping("/targets")
    public ApiResponse<Map<String, Object>> targets(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to view popup targets");
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("roles", jdbcTemplate.queryForList("""
                select role_code roleCode, role_name roleName
                from sys_role
                where status='enabled'
                order by sort_no, id
                """));
        data.put("departments", jdbcTemplate.queryForList("""
                select distinct department_name departmentName
                from sys_user
                where status='enabled' and ifnull(department_name,'')<>''
                order by department_name
                """));
        data.put("users", jdbcTemplate.queryForList("""
                select u.id, u.username, u.real_name realName, u.role_code roleCode,
                       ifnull(u.department_name,'') departmentName,
                       group_concat(distinct r.role_name order by r.sort_no separator '、') roleNames
                from sys_user u
                left join sys_user_role ur on ur.user_id=u.id
                left join sys_role r on r.role_code=ur.role_code
                where u.status='enabled'
                group by u.id,u.username,u.real_name,u.role_code,u.department_name
                order by u.id
                limit 1000
                """));
        return ApiResponse.ok(data);
    }

    @GetMapping("/{id}/receipts")
    public ApiResponse<List<Map<String, Object>>> receipts(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to view global popup receipts");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select u.id userId, u.username, u.real_name realName, u.role_code roleCode,
                       ifnull(u.department_name,'') departmentName,
                       min(n.id) notificationId,
                       date_format(min(n.created_at), '%Y-%m-%d %H:%i') deliveredAt,
                       date_format(max(n.read_at), '%Y-%m-%d %H:%i') confirmedAt,
                       count(n.id) deliveredCount,
                       sum(case when n.read_at is not null then 1 else 0 end) confirmedCount,
                       case when max(n.read_at) is null then '未确认' else '已确认' end status
                from sys_user u
                left join biz_user_notification n on n.deleted=0 and n.receiver_id=u.id
                  and n.notify_type=? and n.reminder_key like concat('global_popup:', ?, ':%')
                where u.status='enabled'
                group by u.id,u.username,u.real_name,u.role_code,u.department_name
                order by max(n.read_at) is null desc, u.id
                """, TYPE, id));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to create global popups");
        jdbcTemplate.update("""
                insert into biz_global_popup(title, content, level, receive_scope, status, effective_at, expire_at,
                  require_confirm, target_url, target_type, target_role_codes, target_department_names, target_user_ids,
                  repeat_mode, content_format, attachment_name, attachment_url, attachment_type, created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                required(p, "title"), required(p, "content"), val(p, "level", "普通"),
                scopeLabel(p), initialStatus(p),
                dateTimeOrNow(p.get("effectiveAt")), dateTime(p.get("expireAt")), bool(p.get("requireConfirm"), true),
                val(p, "targetUrl", ""), targetType(p), csv(p.get("targetRoleCodes")),
                csv(p.get("targetDepartmentNames")), csv(p.get("targetUserIds")), repeatMode(p),
                contentFormat(p), val(p, "attachmentName", ""), val(p, "attachmentUrl", ""),
                val(p, "attachmentType", ""), dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        if ("已发布".equals(val(p, "status", "草稿"))) publish(id, request);
        return ApiResponse.ok(Map.of("id", id));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to update global popups");
        int updated = jdbcTemplate.update("""
                update biz_global_popup
                set title=?, content=?, level=?, receive_scope=?, effective_at=?, expire_at=?, require_confirm=?, target_url=?,
                    target_type=?, target_role_codes=?, target_department_names=?, target_user_ids=?, repeat_mode=?,
                    content_format=?, attachment_name=?, attachment_url=?, attachment_type=?
                where id=? and deleted=0 and status<>'已发布'
                """,
                required(p, "title"), required(p, "content"), val(p, "level", "普通"),
                scopeLabel(p), dateTimeOrNow(p.get("effectiveAt")), dateTime(p.get("expireAt")),
                bool(p.get("requireConfirm"), true), val(p, "targetUrl", ""), targetType(p),
                csv(p.get("targetRoleCodes")), csv(p.get("targetDepartmentNames")), csv(p.get("targetUserIds")),
                repeatMode(p), contentFormat(p), val(p, "attachmentName", ""), val(p, "attachmentUrl", ""),
                val(p, "attachmentType", ""), id);
        if (updated == 0) return ApiResponse.badRequest("已发布弹窗请先停用后再调整");
        if ("已发布".equals(val(p, "status", "草稿"))) publish(id, request);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/publish")
    public ApiResponse<Object> publish(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to publish global popups");
        List<Map<String, Object>> rows = popupRows(id);
        if (rows.isEmpty()) return ApiResponse.badRequest("弹窗不存在");
        Map<String, Object> popup = rows.get(0);
        if (isFuture(popup.get("effective_at"))) {
            jdbcTemplate.update("""
                    update biz_global_popup
                    set status='待发布', stopped_at=null
                    where id=? and deleted=0
                    """, id);
            return ApiResponse.ok(Map.of("scheduled", true));
        }
        int sent = deliverPopup(id, popup, user, false);
        jdbcTemplate.update("""
                update biz_global_popup
                set status='已发布', published_at=ifnull(published_at, now()), stopped_at=null
                where id=? and deleted=0
                """, id);
        return ApiResponse.ok(Map.of("sent", sent));
    }

    @PostMapping("/{id}/stop")
    public ApiResponse<Object> stop(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to stop global popups");
        int updated = jdbcTemplate.update("""
                update biz_global_popup
                set status='已停用', stopped_at=now()
                where id=? and deleted=0
                """, id);
        jdbcTemplate.update("""
                update biz_user_notification
                set deleted=1
                where notify_type=? and reminder_key like concat('global_popup:', ?, ':%') and read_at is null
                """, TYPE, id);
        if (updated == 0) return ApiResponse.badRequest("弹窗不存在");
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!canManage(user)) return ApiResponse.forbidden("no permission to delete global popups");
        int updated = jdbcTemplate.update("""
                update biz_global_popup
                set deleted=1
                where id=? and deleted=0 and status<>'已发布'
                """, id);
        if (updated == 0) return ApiResponse.badRequest("仅草稿、待发布或已停用弹窗可删除");
        return ApiResponse.ok(null);
    }

    private List<Map<String, Object>> popupRows(Long id) {
        return jdbcTemplate.queryForList("""
                select *
                from biz_global_popup
                where id=? and deleted=0
                """, id);
    }

    private int deliverPopup(Long popupId, Map<String, Object> popup, Map<String, Object> sender, boolean daily) {
        List<Map<String, Object>> users = targetUsers(popup);
        int sent = 0;
        for (Map<String, Object> receiver : users) {
            Long receiverId = longOrNull(receiver.get("id"));
            if (receiverId == null) continue;
            String key = notificationKey(popupId, receiverId, "daily".equals(clean(popup.get("repeat_mode"))) || daily);
            try {
                sent += jdbcTemplate.update("""
                        insert into biz_user_notification(receiver_id, receiver_name, sender_id, sender_name,
                          notify_type, send_mode, title, content, biz_date, period_label, target_url, reminder_key)
                        values(?,?,?,?,?,?,?,?,?,?,?,?)
                        """,
                        receiverId, clean(receiver.get("real_name")),
                        sender == null ? null : dataScopeService.currentUserId(sender),
                        sender == null ? "系统定时发布" : dataScopeService.currentRealName(sender),
                        TYPE, daily ? "daily" : "manual", clean(popup.get("title")), clean(popup.get("content")),
                        LocalDate.now(), clean(popup.getOrDefault("level", "普通")),
                        clean(popup.get("target_url")), key);
            } catch (DuplicateKeyException ignored) {
                sent += jdbcTemplate.update("""
                        update biz_user_notification
                        set deleted=0, sender_id=?, sender_name=?, title=?, content=?,
                            period_label=?, target_url=?, updated_at=now()
                        where reminder_key=?
                        """,
                        sender == null ? null : dataScopeService.currentUserId(sender),
                        sender == null ? "系统定时发布" : dataScopeService.currentRealName(sender),
                        clean(popup.get("title")), clean(popup.get("content")),
                        clean(popup.getOrDefault("level", "普通")),
                        clean(popup.get("target_url")), key);
            }
        }
        return sent;
    }

    private List<Map<String, Object>> targetUsers(Map<String, Object> popup) {
        String type = clean(popup.getOrDefault("target_type", "all"));
        if ("role".equals(type) && !clean(popup.get("target_role_codes")).isBlank()) {
            List<String> roles = List.of(clean(popup.get("target_role_codes")).split(","));
            String placeholders = String.join(",", roles.stream().map(v -> "?").toList());
            return jdbcTemplate.queryForList("""
                    select distinct u.id, u.real_name
                    from sys_user u
                    left join sys_user_role ur on ur.user_id=u.id
                    where u.status='enabled' and (u.role_code in (%s) or ur.role_code in (%s))
                    order by u.id
                    """.formatted(placeholders, placeholders), concatArgs(roles, roles));
        }
        if ("department".equals(type) && !clean(popup.get("target_department_names")).isBlank()) {
            List<String> departments = List.of(clean(popup.get("target_department_names")).split(","));
            String placeholders = String.join(",", departments.stream().map(v -> "?").toList());
            return jdbcTemplate.queryForList("""
                    select id, real_name
                    from sys_user
                    where status='enabled' and department_name in (%s)
                    order by id
                    """.formatted(placeholders), departments.toArray());
        }
        if ("user".equals(type) && !clean(popup.get("target_user_ids")).isBlank()) {
            List<String> ids = List.of(clean(popup.get("target_user_ids")).split(","));
            String placeholders = String.join(",", ids.stream().map(v -> "?").toList());
            return jdbcTemplate.queryForList("""
                    select id, real_name
                    from sys_user
                    where status='enabled' and id in (%s)
                    order by id
                    """.formatted(placeholders), ids.toArray());
        }
        return jdbcTemplate.queryForList("""
                select id, real_name
                from sys_user
                where status='enabled'
                order by id
                """);
    }

    private Object[] concatArgs(List<String> a, List<String> b) {
        Object[] args = new Object[a.size() + b.size()];
        int i = 0;
        for (String value : a) args[i++] = value;
        for (String value : b) args[i++] = value;
        return args;
    }

    private String notificationKey(Long popupId, Long receiverId, boolean daily) {
        return daily
                ? "global_popup:" + popupId + ":" + LocalDate.now() + ":" + receiverId
                : "global_popup:" + popupId + ":" + receiverId;
    }

    private boolean canManage(Map<String, Object> user) {
        if (user == null || user.isEmpty()) return false;
        String username = String.valueOf(user.getOrDefault("username", ""));
        if ("admin".equals(username) || "system_admin".equals(username)) return true;
        Object roleCodes = user.get("role_codes");
        if (roleCodes instanceof List<?> roles) {
            for (Object role : roles) {
                if (isManagerRole(String.valueOf(role))) return true;
            }
        }
        return isManagerRole(String.valueOf(user.getOrDefault("role_code", "")));
    }

    private boolean isManagerRole(String role) {
        return "system_admin".equals(role)
                || "super_admin".equals(role)
                || "business_admin".equals(role)
                || "operation_manager".equals(role);
    }

    private String scopeLabel(Map<String, Object> p) {
        String type = targetType(p);
        return switch (type) {
            case "role" -> "按角色";
            case "department" -> "按部门";
            case "user" -> "按人员";
            default -> "全员";
        };
    }

    private String targetType(Map<String, Object> p) {
        String value = val(p, "targetType", "all");
        return List.of("all", "role", "department", "user").contains(value) ? value : "all";
    }

    private String repeatMode(Map<String, Object> p) {
        String value = val(p, "repeatMode", "once");
        return "daily".equals(value) ? "daily" : "once";
    }

    private String contentFormat(Map<String, Object> p) {
        String value = val(p, "contentFormat", "text");
        return "html".equals(value) ? "html" : "text";
    }

    private String initialStatus(Map<String, Object> p) {
        String status = val(p, "status", "草稿");
        if ("待发布".equals(status) || "已发布".equals(status)) return status;
        return "草稿";
    }

    private String csv(Object value) {
        if (value == null) return "";
        if (value instanceof List<?> list) {
            return String.join(",", list.stream().map(String::valueOf).filter(v -> !v.isBlank()).toList());
        }
        return String.valueOf(value);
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

    private String clean(Object value) {
        return value == null ? "" : String.valueOf(value);
    }

    private Object dateTime(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : String.valueOf(value);
    }

    private Object dateTimeOrNow(Object value) {
        return value == null || String.valueOf(value).isBlank() ? LocalDateTime.now().withSecond(0).withNano(0).format(DB_TIME) : String.valueOf(value);
    }

    private boolean isFuture(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return false;
        try {
            return LocalDateTime.parse(String.valueOf(value).replace('T', ' ').substring(0, 19), DB_TIME).isAfter(LocalDateTime.now());
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean bool(Object value, boolean def) {
        if (value == null) return def;
        if (value instanceof Boolean bool) return bool;
        if (value instanceof Number number) return number.intValue() != 0;
        return "true".equalsIgnoreCase(String.valueOf(value)) || "1".equals(String.valueOf(value));
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private long longValue(Object value) {
        Long parsed = longOrNull(value);
        return parsed == null ? 0L : parsed;
    }

    private void addColumn(String table, String column, String definition) {
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema=database() and table_name=? and column_name=?
                """, Integer.class, table, column);
        if (count == null || count == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }
}
