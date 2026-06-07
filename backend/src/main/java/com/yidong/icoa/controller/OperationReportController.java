package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.AiChatService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.ByteArrayOutputStream;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping({"/api/reports", "/api/operation-tracking"})
public class OperationReportController {
    private static final Set<String> SUPPORTED_REPORT_TYPES = Set.of("周报", "月报", "运营周报", "运营月报", "工作周报", "下周计划");
    private static final DateTimeFormatter EXPORT_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final long WEATHER_CACHE_TTL_MS = 30L * 60L * 1000L;

    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;
    private final AiChatService aiChatService;
    private final ObjectMapper objectMapper;
    private final Map<String, CachedWeather> weatherCache = new ConcurrentHashMap<>();

    public OperationReportController(JdbcTemplate jdbcTemplate, AuthService authService,
                                     AiChatService aiChatService, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
        this.aiChatService = aiChatService;
        this.objectMapper = objectMapper;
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
                  source_label varchar(255) default null,
                  source_snapshot_json text default null,
                  ai_analysis text default null,
                  evidence_prompt_json text default null,
                  regenerate_count int not null default 0,
                  last_regenerated_at datetime default null,
                  generated_at datetime default null,
                  generated_by bigint default null,
                  generated_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_report_type (report_type),
                  index idx_report_owner (owner_id),
                  index idx_report_period (period_label)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_operation_report", "source_label", "varchar(255) default null");
        addColumn("biz_operation_report", "source_snapshot_json", "text default null");
        addColumn("biz_operation_report", "ai_analysis", "text default null");
        addColumn("biz_operation_report", "evidence_prompt_json", "text default null");
        addColumn("biz_operation_report", "regenerate_count", "int not null default 0");
        addColumn("biz_operation_report", "last_regenerated_at", "datetime default null");
        addColumn("biz_operation_report", "generated_at", "datetime default null");
        addColumn("biz_operation_report", "generated_by", "bigint default null");
        addColumn("biz_operation_report", "generated_by_name", "varchar(100) default null");
        jdbcTemplate.execute("""
                create table if not exists biz_operation_report_regeneration (
                  id bigint primary key auto_increment,
                  report_id bigint not null,
                  action_type varchar(64) not null,
                  before_status varchar(32) default null,
                  content_snapshot mediumtext default null,
                  source_snapshot_json mediumtext default null,
                  ai_analysis text default null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_report_regeneration_report (report_id),
                  index idx_report_regeneration_time (created_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_operation_report_audit (
                  id bigint primary key auto_increment,
                  report_id bigint default null,
                  action varchar(64) not null,
                  action_desc varchar(500) default null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  client_ip varchar(64) default null,
                  user_agent varchar(500) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_report_audit_report (report_id),
                  index idx_report_audit_time (created_at),
                  index idx_report_audit_action (action)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_work_daily (
                  id bigint primary key auto_increment,
                  period_label varchar(100) not null,
                  work_day varchar(32) not null,
                  row_no int not null default 1,
                  project varchar(255) default null,
                  completed_content text,
                  plan_finish_date date default null,
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_work_daily_period (period_label),
                  index idx_work_daily_owner (owner_id),
                  index idx_work_daily_day (work_day)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_next_week_plan_item (
                  id bigint primary key auto_increment,
                  period_label varchar(100) not null,
                  row_no int not null default 1,
                  project varchar(255) default null,
                  plan_task text,
                  expected_end_date date default null,
                  project_description text,
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_next_plan_period (period_label)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('reports:view','周报月报查看','menu',null,'GET:/api/reports/**',87),
                ('reports:write','周报月报维护','button','reports:view','POST:/api/reports/**;PUT:/api/reports/**;DELETE:/api/reports/**',88),
                ('reports:export','报告导出','button','reports:view','GET:/api/reports/**/export/word',89),
                ('operationTracking:view','运营事务跟踪查看','menu',null,'GET:/api/operation-tracking/**',90),
                ('operationTracking:write','运营事务跟踪维护','button','operationTracking:view','POST:/api/operation-tracking/**;PUT:/api/operation-tracking/**;DELETE:/api/operation-tracking/**',91),
                ('operationTracking:export','运营事务跟踪导出','button','operationTracking:view','GET:/api/operation-tracking/**/export/**',92)
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('operator','reports:view'),('operator','reports:write'),('operator','reports:export'),
                ('viewer','reports:view'),('viewer','reports:export'),
                ('staff','reports:view'),('staff','reports:write'),('staff','reports:export'),
                ('operator','operationTracking:view'),('operator','operationTracking:write'),('operator','operationTracking:export'),
                ('viewer','operationTracking:view'),('viewer','operationTracking:export'),
                ('staff','operationTracking:view'),('staff','operationTracking:write'),('staff','operationTracking:export')
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'admin', perm_code from sys_permission where perm_code like 'reports:%'");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'admin', perm_code from sys_permission where perm_code like 'operationTracking:%'");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(required = false) String type) {
        if (type == null || type.isBlank()) {
            return ApiResponse.ok(jdbcTemplate.queryForList("""
                    select id, title, report_type as type, period_label as period, owner_name as owner, status,
                           report_scope as scope, source_label,
                           date_format(generated_at, '%Y-%m-%d %H:%i') as generated,
                           date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                    from biz_operation_report
                    where deleted=0
                    order by updated_at desc
                    limit 300
                    """));
        }
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, title, report_type as type, period_label as period, owner_name as owner, status,
                       report_scope as scope, source_label,
                       date_format(generated_at, '%Y-%m-%d %H:%i') as generated,
                       date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                from biz_operation_report
                where deleted=0 and report_type=?
                order by updated_at desc
                limit 300
                """, type));
    }

    @GetMapping("/operation-stats")
    public ApiResponse<Map<String, Object>> operationStats(@RequestParam(defaultValue = "weekly") String type,
                                                           @RequestParam(defaultValue = "year") String period,
                                                           @RequestParam(required = false) Integer year,
                                                           @RequestParam(required = false) Integer quarter,
                                                           @RequestParam(required = false) Integer month,
                                                           @RequestParam(required = false) String startDate,
                                                           @RequestParam(required = false) String endDate,
                                                           HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user) && !"viewer".equals(String.valueOf(user.get("role_code")))) {
            return ApiResponse.forbidden("operation report stats are only available to operation roles");
        }
        try {
            PeriodRange range = normalizeRange(type, period, year, quarter, month, startDate, endDate);
            return ApiResponse.ok(buildOperationStats(range));
        } catch (Exception e) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("error", e.getMessage());
            fallback.put("summary", Map.of());
            fallback.put("sources", List.of());
            fallback.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
            return ApiResponse.ok(fallback);
        }
    }

    @GetMapping("/work-daily")
    public ApiResponse<List<Map<String, Object>>> workDaily(@RequestParam String period, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, work_day as day, row_no as no, project, completed_content as content,
                       date_format(plan_finish_date, '%Y-%m-%d') as due,
                       owner_id, owner_name, date_format(updated_at, '%Y-%m-%d %H:%i') as updated
                from biz_work_daily
                where deleted=0 and period_label=? and (? or owner_id=?)
                order by field(work_day,'周一','周二','周三','周四','周五','周六','周日'), row_no, id
                """, period, isSystemAdmin(user) || isOperator(user), user.get("id")));
    }

    @GetMapping("/work-week-weather")
    public ApiResponse<Map<String, Object>> workWeekWeather(@RequestParam String startDate,
                                                            @RequestParam String endDate,
                                                            HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        LocalDate start = LocalDate.parse(startDate);
        LocalDate end = LocalDate.parse(endDate);
        if (end.isBefore(start)) end = start;
        if (end.isAfter(start.plusDays(6))) end = start.plusDays(6);

        String ip = clientIp(request);
        String cacheKey = ip + "|" + start + "|" + end;
        CachedWeather cached = weatherCache.get(cacheKey);
        long now = System.currentTimeMillis();
        if (cached != null && now - cached.createdAt < WEATHER_CACHE_TTL_MS) {
            return ApiResponse.ok(cached.data);
        }

        Map<String, Object> location = resolveIpLocation(ip);
        String city = String.valueOf(location.getOrDefault("city", "登录IP定位"));
        Map<String, Object> days = fetchWeatherDays(city, location, start, end);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("city", city);
        data.put("days", days);
        data.put("source", "ip-api/open-meteo");
        weatherCache.put(cacheKey, new CachedWeather(data, now));
        return ApiResponse.ok(data);
    }

    @PostMapping("/work-daily/batch")
    public ApiResponse<Object> saveWorkDaily(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        String period = val(body, "period");
        if (period.isBlank()) return ApiResponse.badRequest("period required");
        jdbcTemplate.update("update biz_work_daily set deleted=1 where period_label=? and owner_id=?", period, user.get("id"));
        int saved = 0;
        for (Map<String, Object> row : list(body.get("rows"))) {
            String day = val(row, "day");
            String project = val(row, "project");
            String content = val(row, "content");
            if (day.isBlank() || (project.isBlank() && content.isBlank())) continue;
            jdbcTemplate.update("""
                    insert into biz_work_daily(period_label, work_day, row_no, project, completed_content,
                      plan_finish_date, owner_id, owner_name)
                    values(?,?,?,?,?,?,?,?)
                    """, period, day, number(row.get("no")), project, content, nullableDate(val(row, "due")),
                    user.get("id"), user.get("real_name"));
            saved++;
        }
        return ApiResponse.ok(Map.of("saved", saved));
    }

    @GetMapping("/next-week-plan")
    public ApiResponse<List<Map<String, Object>>> nextWeekPlan(@RequestParam String period, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, row_no as no, project, plan_task as task,
                       date_format(expected_end_date, '%Y-%m-%d') as due,
                       project_description as description, owner_id, owner_name,
                       date_format(updated_at, '%Y-%m-%d %H:%i') as updated
                from biz_next_week_plan_item
                where deleted=0 and period_label=?
                order by row_no, id
                """, period));
    }

    @PostMapping("/next-week-plan/batch")
    public ApiResponse<Object> saveNextWeekPlan(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user)) return ApiResponse.forbidden("only operation managers and system admins can maintain company plan");
        String period = val(body, "period");
        if (period.isBlank()) return ApiResponse.badRequest("period required");
        jdbcTemplate.update("update biz_next_week_plan_item set deleted=1 where period_label=?", period);
        int saved = 0;
        for (Map<String, Object> row : list(body.get("rows"))) {
            String project = val(row, "project");
            String task = val(row, "task");
            String description = val(row, "description");
            if (project.isBlank() && task.isBlank() && description.isBlank()) continue;
            jdbcTemplate.update("""
                    insert into biz_next_week_plan_item(period_label, row_no, project, plan_task,
                      expected_end_date, project_description, owner_id, owner_name)
                    values(?,?,?,?,?,?,?,?)
                    """, period, number(row.get("no")), project, task, nullableDate(val(row, "due")),
                    description, user.get("id"), user.get("real_name"));
            saved++;
        }
        return ApiResponse.ok(Map.of("saved", saved));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("登录已失效");
        String type = val(body, "type");
        ApiResponse<Object> validation = validateWrite(type, user, false, null);
        if (validation != null) return validation;

        String title = val(body, "title");
        String period = val(body, "period");
        ApiResponse<Object> dataValidation = validateDataSnapshot(type, val(body, "sourceSnapshot"));
        if (dataValidation != null) return dataValidation;
        if (title.isBlank() || period.isBlank()) return ApiResponse.badRequest("报告标题和统计周期不能为空");
        Long exists = jdbcTemplate.queryForObject("""
                select count(*) from biz_operation_report
                where deleted=0 and report_type=? and period_label=? and ifnull(owner_id,0)=?
                """, Long.class, type, period, reportOwnerId(type, user));
        if (exists != null && exists > 0) return ApiResponse.fail("本周期报告已存在，请在报告留存中编辑，避免重复提交");

        jdbcTemplate.update("""
                insert into biz_operation_report(title, report_type, period_label, report_scope, content, status,
                  owner_id, owner_name, source_label, source_snapshot_json, generated_at, generated_by, generated_by_name)
                values(?,?,?,?,?,?,?,?,?, ?, now(), ?, ?)
                """, title, type, period, val(body, "scope"), val(body, "content"), val(body, "status", "草稿"),
                reportOwnerId(type, user), reportOwnerName(type, user), sourceLabel(type), val(body, "sourceSnapshot"),
                user.get("id"), user.get("real_name"));
        return ApiResponse.ok(Map.of("saved", true));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("登录已失效");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select owner_id, report_type from biz_operation_report where id=? and deleted=0", id);
        if (rows.isEmpty()) return ApiResponse.fail("报告不存在或已删除");
        ApiResponse<Object> validation = validateWrite(String.valueOf(rows.get(0).get("report_type")), user, true, rows.get(0));
        if (validation != null) return validation;

        jdbcTemplate.update("""
                update biz_operation_report
                set title=?, period_label=?, content=?, status=?,
                    source_snapshot_json=case when ?<>'' then ? else source_snapshot_json end,
                    generated_at=case when ?<>'' then now() else generated_at end,
                    generated_by=case when ?<>'' then ? else generated_by end,
                    generated_by_name=case when ?<>'' then ? else generated_by_name end,
                    updated_at=now()
                where id=?
                """, val(body, "title"), val(body, "period"), val(body, "content"), val(body, "status", "草稿"),
                val(body, "sourceSnapshot"), val(body, "sourceSnapshot"), val(body, "sourceSnapshot"), user.get("id"),
                val(body, "sourceSnapshot"), user.get("real_name"), id);
        return ApiResponse.ok(Map.of("updated", true));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("登录已失效");
        if (!isSystemAdmin(user)) return ApiResponse.forbidden("仅系统管理员可以删除报告");
        jdbcTemplate.update("update biz_operation_report set deleted=1 where id=?", id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @PostMapping("/ai-analysis")
    public ApiResponse<Map<String, Object>> aiAnalysis(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        Map<String, Object> snapshot = map(body.get("sourceSnapshot"));
        String type = val(body, "type", "周报");
        String title = val(body, "title", "运营报告");
        String content = val(body, "content");
        Map<String, Object> result = buildAiAnalysis(type, title, content, snapshot);
        audit(null, "ai_analysis", "generate report ai analysis", user, request);
        return ApiResponse.ok(result);
    }

    @PostMapping("/{id}/regenerate")
    public ApiResponse<Object> regenerate(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, title, report_type, period_label, content, status, source_snapshot_json
                from biz_operation_report
                where id=? and deleted=0
                """, id);
        if (rows.isEmpty()) return ApiResponse.fail("report not found");
        ApiResponse<Object> validation = validateWrite(String.valueOf(rows.get(0).get("report_type")), user, true, rows.get(0));
        if (validation != null) return validation;
        Map<String, Object> old = rows.get(0);
        String sourceSnapshot = val(body, "sourceSnapshot", String.valueOf(old.get("source_snapshot_json") == null ? "" : old.get("source_snapshot_json")));
        Map<String, Object> snapshot = parseJsonMap(sourceSnapshot);
        String title = val(body, "title", String.valueOf(old.get("title")));
        String content = val(body, "content", String.valueOf(old.get("content") == null ? "" : old.get("content")));
        Map<String, Object> analysis = buildAiAnalysis(String.valueOf(old.get("report_type")), title, content, snapshot);
        String analysisJson = toJson(analysis);
        jdbcTemplate.update("""
                insert into biz_operation_report_regeneration(report_id, action_type, before_status, content_snapshot,
                  source_snapshot_json, ai_analysis, operator_id, operator_name)
                values(?,?,?,?,?,?,?,?)
                """, id, "regenerate", old.get("status"), old.get("content"), old.get("source_snapshot_json"),
                analysisJson, user.get("id"), user.get("real_name"));
        jdbcTemplate.update("""
                update biz_operation_report
                set title=?, content=?, source_snapshot_json=case when ?<>'' then ? else source_snapshot_json end,
                    ai_analysis=?, evidence_prompt_json=?, regenerate_count=regenerate_count+1,
                    last_regenerated_at=now(), generated_at=now(), generated_by=?, generated_by_name=?, updated_at=now()
                where id=?
                """, title, content, sourceSnapshot, sourceSnapshot, val(analysis, "analysis"),
                toJson(analysis.get("evidencePrompts")), user.get("id"), user.get("real_name"), id);
        audit(id, "regenerate", "regenerate report with ai analysis", user, request);
        return ApiResponse.ok(Map.of("regenerated", true, "analysis", analysis));
    }

    @GetMapping("/{id}/regenerations")
    public ApiResponse<List<Map<String, Object>>> regenerations(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        audit(id, "view_regenerations", "view report regeneration records", user, request);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, report_id, action_type, before_status, operator_name,
                       date_format(created_at, '%Y-%m-%d %H:%i') as created_at, ai_analysis
                from biz_operation_report_regeneration
                where report_id=?
                order by created_at desc, id desc
                limit 50
                """, id));
    }

    @GetMapping("/audit-logs")
    public ApiResponse<List<Map<String, Object>>> auditLogs(HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user)) return ApiResponse.forbidden("forbidden");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, report_id, action, action_desc, operator_name, client_ip,
                       date_format(created_at, '%Y-%m-%d %H:%i') as created_at
                from biz_operation_report_audit
                order by created_at desc, id desc
                limit 200
                """));
    }

    @GetMapping("/{id}/export/word")
    public void exportWord(@PathVariable Long id, HttpServletRequest request, HttpServletResponse response) throws Exception {
        Map<String, Object> user = currentUser(request);
        if (user == null) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, title, report_type, period_label, report_scope, content, status, owner_id, owner_name,
                       source_label, generated_by_name, generated_at, updated_at
                from biz_operation_report
                where id=? and deleted=0
                """, id);
        if (rows.isEmpty() || !canExport(user, rows.get(0))) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }

        Map<String, Object> row = rows.get(0);
        String title = String.valueOf(row.get("title"));
        response.setContentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''"
                + URLEncoder.encode(title + ".docx", StandardCharsets.UTF_8).replace("+", "%20"));
        try (XWPFDocument document = new XWPFDocument()) {
            addParagraph(document, title, true, 18, ParagraphAlignment.CENTER);
            Map<String, String> meta = new LinkedHashMap<>();
            meta.put("报告类型", String.valueOf(row.get("report_type")));
            meta.put("统计周期", String.valueOf(row.get("period_label")));
            meta.put("生成用户", String.valueOf(row.get("generated_by_name") == null ? row.get("owner_name") : row.get("generated_by_name")));
            meta.put("导出时间", LocalDateTime.now().format(EXPORT_TIME));
            meta.put("数据来源", String.valueOf(row.get("source_label") == null ? sourceLabel(String.valueOf(row.get("report_type"))) : row.get("source_label")));
            meta.forEach((key, value) -> addParagraph(document, key + "：" + value, false, 11, ParagraphAlignment.LEFT));
            addParagraph(document, "", false, 10, ParagraphAlignment.LEFT);
            String content = String.valueOf(row.get("content") == null ? "" : row.get("content"));
            for (String block : content.split("\\R\\R+")) {
                addParagraph(document, block, false, 11, ParagraphAlignment.LEFT);
            }
            document.write(response.getOutputStream());
        }
    }

    @GetMapping("/{id}/export/pdf")
    public void exportPdf(@PathVariable Long id, HttpServletRequest request, HttpServletResponse response) throws Exception {
        Map<String, Object> user = currentUser(request);
        if (user == null) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, title, report_type, period_label, report_scope, content, status, owner_id, owner_name,
                       source_label, generated_by_name, generated_at, updated_at, ai_analysis, evidence_prompt_json
                from biz_operation_report
                where id=? and deleted=0
                """, id);
        if (rows.isEmpty() || !canExport(user, rows.get(0))) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        Map<String, Object> row = rows.get(0);
        String title = String.valueOf(row.get("title"));
        StringBuilder text = new StringBuilder();
        text.append(title).append("\n\n");
        text.append("报告类型：").append(row.get("report_type")).append("\n");
        text.append("统计周期：").append(row.get("period_label")).append("\n");
        text.append("数据来源：").append(row.get("source_label") == null ? sourceLabel(String.valueOf(row.get("report_type"))) : row.get("source_label")).append("\n");
        text.append("导出时间：").append(LocalDateTime.now().format(EXPORT_TIME)).append("\n\n");
        if (row.get("ai_analysis") != null) {
            text.append("AI分析\n").append(row.get("ai_analysis")).append("\n\n");
        }
        text.append(String.valueOf(row.get("content") == null ? "" : row.get("content")));
        byte[] pdf = simpleChinesePdf(text.toString());
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''"
                + URLEncoder.encode(title + ".pdf", StandardCharsets.UTF_8).replace("+", "%20"));
        response.getOutputStream().write(pdf);
        audit(id, "export_pdf", "export report pdf", user, request);
    }

    private ApiResponse<Object> validateWrite(String type, Map<String, Object> user, boolean editing, Map<String, Object> row) {
        if (!SUPPORTED_REPORT_TYPES.contains(type)) return ApiResponse.badRequest("不支持的报告类型");
        if (isSystemAdmin(user)) return null;
        if ("运营周报".equals(type) || "运营月报".equals(type) || "周报".equals(type) || "月报".equals(type)) {
            return isOperator(user) ? null : ApiResponse.forbidden("仅运营主管和系统管理员可以生成或编辑运营周报/月报");
        }
        if ("下周计划".equals(type)) {
            return isOperator(user) ? null : ApiResponse.forbidden("仅运营主管和系统管理员可以维护公司下周计划");
        }
        if ("工作周报".equals(type)) {
            if (!editing) return null;
            return String.valueOf(user.get("id")).equals(String.valueOf(row.get("owner_id")))
                    ? null : ApiResponse.forbidden("普通员工只能编辑本人工作周报");
        }
        return ApiResponse.forbidden("无权维护该报告");
    }

    private boolean canExport(Map<String, Object> user, Map<String, Object> row) {
        String type = String.valueOf(row.get("report_type"));
        if (isSystemAdmin(user) || isOperator(user) || "viewer".equals(String.valueOf(user.get("role_code")))) return true;
        return "工作周报".equals(type) && String.valueOf(user.get("id")).equals(String.valueOf(row.get("owner_id")));
    }

    private boolean isSystemAdmin(Map<String, Object> user) {
        return "admin".equals(String.valueOf(user.get("role_code")));
    }

    private boolean isOperator(Map<String, Object> user) {
        String role = String.valueOf(user.get("role_code"));
        return "operator".equals(role) || "operation_manager".equals(role);
    }

    private Object reportOwnerId(String type, Map<String, Object> user) {
        return "工作周报".equals(type) ? user.get("id") : 0;
    }

    private String reportOwnerName(String type, Map<String, Object> user) {
        return "工作周报".equals(type) ? String.valueOf(user.get("real_name")) : "公司";
    }

    private String sourceLabel(String type) {
        if ("运营周报".equals(type) || "运营月报".equals(type) || "周报".equals(type) || "月报".equals(type)) return "合同管理、项目台账、运营大屏、专题跟踪";
        if ("工作周报".equals(type)) return "本人周一至周日日报表格";
        if ("下周计划".equals(type)) return "公司级下周计划表格";
        return "新报告中心";
    }

    private void addParagraph(XWPFDocument document, String text, boolean bold, int fontSize, ParagraphAlignment align) {
        XWPFParagraph paragraph = document.createParagraph();
        paragraph.setAlignment(align);
        XWPFRun run = paragraph.createRun();
        run.setFontFamily("Microsoft YaHei");
        run.setFontSize(fontSize);
        run.setBold(bold);
        run.setText(text == null ? "" : text);
    }

    private Map<String, Object> buildAiAnalysis(String type, String title, String content, Map<String, Object> snapshot) {
        Map<String, Object> summary = map(snapshot.get("summary"));
        long total = totalBusinessCount(summary);
        List<Map<String, Object>> evidence = evidencePrompts(snapshot);
        List<String> warnings = emptyDataWarnings(snapshot);
        String local = "报告《" + title + "》已基于真实快照分析：合同" + number(summary.get("contractCount")) + "个，项目" + number(summary.get("projectCount"))
                + "项，运营商专利" + number(summary.get("operatorPatentCount")) + "项。"
                + (warnings.isEmpty() ? "建议重点核对风险项目、未回款金额和来源更新时间。" : "当前存在空数据来源，提交前需补充或确认无数据原因。");
        String analysis = local;
        try {
            Map<String, Object> aiPayload = new LinkedHashMap<>();
            aiPayload.put("message", "请分析运营报告，必须指出空数据、证据链缺口和下周期建议。报告类型：" + type + "。标题：" + title + "。内容：" + content);
            aiPayload.put("period", "year");
            Map<String, Object> ai = aiChatService.chat(aiPayload);
            String reply = String.valueOf(ai.get("reply") == null ? "" : ai.get("reply"));
            if (!reply.isBlank()) analysis = reply;
        } catch (Exception ignored) {
            analysis = local;
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("analysis", analysis);
        result.put("emptyDataWarnings", warnings);
        result.put("evidencePrompts", evidence);
        result.put("canSubmit", total > 0 && warnings.size() < 5);
        result.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return result;
    }

    private ApiResponse<Object> validateDataSnapshot(String type, String sourceSnapshot) {
        if (!isOperationReportType(type)) return null;
        if (sourceSnapshot == null || sourceSnapshot.isBlank()) {
            return ApiResponse.badRequest("运营报告必须先生成真实数据快照后再保存");
        }
        Map<String, Object> snapshot = parseJsonMap(sourceSnapshot);
        if (snapshot.isEmpty()) return ApiResponse.badRequest("运营报告数据快照格式异常，请重新生成");
        if (totalBusinessCount(map(snapshot.get("summary"))) <= 0) {
            return ApiResponse.badRequest("本周期合同、项目、运营商专利均为空，请确认周期或补充无数据说明后再生成");
        }
        return null;
    }

    private boolean isOperationReportType(String type) {
        return "周报".equals(type) || "月报".equals(type) || "运营周报".equals(type) || "运营月报".equals(type);
    }

    private long totalBusinessCount(Map<String, Object> summary) {
        return number(summary.get("contractCount")) + number(summary.get("projectCount")) + number(summary.get("operatorPatentCount"));
    }

    private List<String> emptyDataWarnings(Map<String, Object> snapshot) {
        List<String> warnings = new ArrayList<>();
        for (Map<String, Object> row : list(snapshot.get("sources"))) {
            if (number(row.get("count")) <= 0) {
                warnings.add(String.valueOf(row.get("module")) + "本周期无数据，请确认是否符合真实经营情况");
            }
        }
        return warnings;
    }

    private List<Map<String, Object>> evidencePrompts(Map<String, Object> snapshot) {
        List<Map<String, Object>> prompts = new ArrayList<>();
        for (Map<String, Object> row : list(snapshot.get("sources"))) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("module", row.get("module"));
            item.put("sourceTable", row.get("sourceTable"));
            item.put("dateField", row.get("dateField"));
            item.put("count", row.get("count"));
            item.put("prompt", number(row.get("count")) > 0
                    ? "已形成证据链，可抽查来源表和更新时间"
                    : "缺少本周期记录，需补充无数据说明或调整统计周期");
            prompts.add(item);
        }
        return prompts;
    }

    private void audit(Long reportId, String action, String desc, Map<String, Object> user, HttpServletRequest request) {
        try {
            jdbcTemplate.update("""
                    insert into biz_operation_report_audit(report_id, action, action_desc, operator_id, operator_name, client_ip, user_agent)
                    values(?,?,?,?,?,?,?)
                    """, reportId, action, desc, user.get("id"), user.get("real_name"), clientIp(request), request.getHeader("User-Agent"));
        } catch (Exception ignored) {
        }
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) return forwarded.split(",")[0].trim();
        return request.getRemoteAddr();
    }

    private Map<String, Object> resolveIpLocation(String ip) {
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("city", "登录IP定位");
        if (ip == null || ip.isBlank() || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.") || "0:0:0:0:0:0:0:1".equals(ip)) {
            return fallback;
        }
        try {
            String url = "http://ip-api.com/json/" + URLEncoder.encode(ip, StandardCharsets.UTF_8) + "?fields=status,city,lat,lon&lang=zh-CN";
            Map<String, Object> data = parseRemoteJson(url);
            if (!"success".equals(String.valueOf(data.get("status")))) return fallback;
            fallback.put("city", String.valueOf(data.getOrDefault("city", "登录IP定位")));
            fallback.put("lat", data.get("lat"));
            fallback.put("lon", data.get("lon"));
        } catch (Exception ignored) {
        }
        return fallback;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fetchWeatherDays(String city, Map<String, Object> location, LocalDate start, LocalDate end) {
        Map<String, Object> days = new LinkedHashMap<>();
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
            days.put(String.valueOf(day), weatherItem(city, "暂无天气", ""));
        }
        try {
            Object lat = location.get("lat");
            Object lon = location.get("lon");
            if (lat == null || lon == null) {
                Map<String, Object> geo = parseRemoteJson("https://geocoding-api.open-meteo.com/v1/search?name=" + URLEncoder.encode(city, StandardCharsets.UTF_8) + "&count=1&language=zh&format=json");
                List<Object> results = (List<Object>) geo.get("results");
                if (results == null || results.isEmpty() || !(results.get(0) instanceof Map<?, ?> first)) return days;
                lat = first.get("latitude");
                lon = first.get("longitude");
            }
            LocalDate today = LocalDate.now();
            if (start.isBefore(today)) {
                LocalDate historyEnd = end.isBefore(today) ? end : today.minusDays(1);
                fillWeatherRange(days, city, lat, lon, start, historyEnd, true);
            }
            if (!end.isBefore(today)) {
                LocalDate forecastStart = start.isAfter(today) ? start : today;
                fillWeatherRange(days, city, lat, lon, forecastStart, end, false);
            }
        } catch (Exception ignored) {
        }
        return days;
    }

    @SuppressWarnings("unchecked")
    private void fillWeatherRange(Map<String, Object> days, String city, Object lat, Object lon,
                                  LocalDate start, LocalDate end, boolean history) throws Exception {
        if (end.isBefore(start)) return;
        Map<String, Object> daily = map(parseRemoteJson(weatherUrl(lat, lon, start, end, history)).get("daily"));
        List<Object> dates = (List<Object>) daily.get("time");
        List<Object> codes = (List<Object>) daily.get("weather_code");
        List<Object> maxTemps = (List<Object>) daily.get("temperature_2m_max");
        List<Object> minTemps = (List<Object>) daily.get("temperature_2m_min");
        for (int i = 0; dates != null && i < dates.size(); i++) {
            String date = String.valueOf(dates.get(i));
            String text = weatherCodeName(valueAt(codes, i));
            String temp = temperatureRange(valueAt(minTemps, i), valueAt(maxTemps, i));
            days.put(date, weatherItem(city, text, temp));
        }
    }

    private String weatherUrl(Object lat, Object lon, LocalDate start, LocalDate end, boolean history) {
        String host = history ? "https://archive-api.open-meteo.com/v1/archive" : "https://api.open-meteo.com/v1/forecast";
        return host + "?latitude=" + lat + "&longitude=" + lon
                + "&start_date=" + start + "&end_date=" + end
                + "&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai";
    }

    private Map<String, Object> weatherItem(String city, String text, String temperature) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("city", city == null || city.isBlank() ? "登录IP定位" : city);
        item.put("text", text == null || text.isBlank() ? "暂无天气" : text);
        item.put("temperature", temperature == null ? "" : temperature);
        return item;
    }

    private Object valueAt(List<Object> values, int index) {
        return values == null || index >= values.size() ? null : values.get(index);
    }

    private String temperatureRange(Object min, Object max) {
        if (min == null || max == null) return "";
        return Math.round(Double.parseDouble(String.valueOf(min))) + "℃-" + Math.round(Double.parseDouble(String.valueOf(max))) + "℃";
    }

    private String weatherCodeName(Object codeValue) {
        if (codeValue == null) return "暂无天气";
        int code = Integer.parseInt(String.valueOf(codeValue).replace(".0", ""));
        if (code == 0) return "晴";
        if (code == 1 || code == 2) return "少云";
        if (code == 3) return "多云";
        if (code == 45 || code == 48) return "雾";
        if (code >= 51 && code <= 57) return "毛毛雨";
        if (code >= 61 && code <= 67) return "雨";
        if (code >= 71 && code <= 77) return "雪";
        if (code >= 80 && code <= 82) return "阵雨";
        if (code >= 85 && code <= 86) return "阵雪";
        if (code >= 95) return "雷雨";
        return "暂无天气";
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseRemoteJson(String urlValue) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(urlValue).openConnection();
        connection.setConnectTimeout(1200);
        connection.setReadTimeout(1200);
        connection.setRequestProperty("User-Agent", "icoa-operation-report/1.0");
        try (var input = connection.getInputStream()) {
            return objectMapper.readValue(input, Map.class);
        }
    }

    private record CachedWeather(Map<String, Object> data, long createdAt) {
    }

    private byte[] simpleChinesePdf(String text) throws Exception {
        String[] lines = wrapPdfLines(text == null ? "" : text, 34).toArray(String[]::new);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        List<Integer> offsets = new ArrayList<>();
        writePdf(out, "%PDF-1.4\n");
        offsets.add(out.size());
        writePdf(out, "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
        offsets.add(out.size());
        writePdf(out, "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n");
        offsets.add(out.size());
        writePdf(out, "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n");
        offsets.add(out.size());
        writePdf(out, "4 0 obj << /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [6 0 R] >> endobj\n");
        StringBuilder stream = new StringBuilder("BT /F1 11 Tf 50 800 Td 14 TL\n");
        int max = Math.min(lines.length, 52);
        for (int i = 0; i < max; i++) {
            if (i > 0) stream.append("T*\n");
            stream.append("<").append(utf16Hex(lines[i])).append("> Tj\n");
        }
        stream.append("ET\n");
        byte[] content = stream.toString().getBytes(StandardCharsets.US_ASCII);
        offsets.add(out.size());
        writePdf(out, "5 0 obj << /Length " + content.length + " >> stream\n");
        out.write(content);
        writePdf(out, "endstream endobj\n");
        offsets.add(out.size());
        writePdf(out, "6 0 obj << /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 2 >> >> endobj\n");
        int xref = out.size();
        writePdf(out, "xref\n0 7\n0000000000 65535 f \n");
        for (Integer offset : offsets) writePdf(out, String.format("%010d 00000 n \n", offset));
        writePdf(out, "trailer << /Size 7 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
        return out.toByteArray();
    }

    private List<String> wrapPdfLines(String text, int width) {
        List<String> lines = new ArrayList<>();
        for (String raw : text.split("\\R")) {
            String line = raw == null ? "" : raw;
            while (line.length() > width) {
                lines.add(line.substring(0, width));
                line = line.substring(width);
            }
            lines.add(line);
        }
        return lines;
    }

    private void writePdf(ByteArrayOutputStream out, String value) throws Exception {
        out.write(value.getBytes(StandardCharsets.US_ASCII));
    }

    private String utf16Hex(String value) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_16BE);
        StringBuilder hex = new StringBuilder();
        for (byte b : bytes) hex.append(String.format("%02X", b));
        return hex.toString();
    }

    private Map<String, Object> buildOperationStats(PeriodRange range) {
        String projectDate = "ifnull(order_time, date(updated_at))";
        String contractDate = "ifnull(sign_date, date(updated_at))";
        String patentDate = "ifnull(submit_date, date(updated_at))";

        String projectPeriod = projectDate + " >= ? and " + projectDate + " < ?";
        String contractPeriod = contractDate + " >= ? and " + contractDate + " < ?";
        String patentPeriod = patentDate + " >= ? and " + patentDate + " < ?";
        Object[] args = new Object[] {range.start(), range.endExclusive()};

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("contractCount", count("select count(*) from biz_contract where deleted=0 and " + contractPeriod, args));
        summary.put("contractAmount", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and " + contractPeriod, args));
        summary.put("projectCount", count("select count(*) from biz_project where deleted=0 and " + projectPeriod, args));
        summary.put("riskProjectCount", count("select count(*) from biz_project where deleted=0 and " + projectPeriod + " and (ifnull(risk_note,'')<>'' or (actual_finish_date is null and planned_finish_date < curdate()))", args));
        summary.put("operatorPatentCount", count("select count(*) from biz_operator_patent where deleted=0 and " + patentPeriod, args));
        summary.put("operatorPatentAmount", money("select ifnull(sum(ifnull(order_amount, quote_amount)),0) from biz_operator_patent where deleted=0 and " + patentPeriod, args));
        summary.put("dashboardProjectAmount", money("select ifnull(sum(project_amount),0) from biz_project where deleted=0 and " + projectPeriod, args));
        summary.put("dashboardPurchaseAmount", money("select ifnull(sum(purchase_amount),0) from biz_project where deleted=0 and " + projectPeriod, args));
        summary.put("dashboardNetSalesAmount", money("select ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) from biz_project where deleted=0 and " + projectPeriod, args));
        summary.put("dashboardPaymentAmount", money("select ifnull(sum(payment_amount),0) from biz_project where deleted=0 and " + projectPeriod, args));
        summary.put("dashboardUnpaidAmount", money("select ifnull(sum(greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0)),0) from biz_project where deleted=0 and " + projectPeriod, args));

        Map<String, Object> contracts = new LinkedHashMap<>();
        contracts.put("byStatus", rows("""
                select ifnull(contract_status,'未标记') status, count(*) count, ifnull(sum(contract_amount),0) amount
                from biz_contract
                where deleted=0 and """ + contractPeriod + """
                group by ifnull(contract_status,'未标记')
                order by count desc, amount desc
                """, args));
        contracts.put("recent", rows("""
                select id, contract_no contractNo, contract_name contractName, customer_name customerName,
                       contract_amount amount, payment_amount paymentAmount, sign_date signDate, contract_status status
                from biz_contract
                where deleted=0 and """ + contractPeriod + """
                order by sign_date desc, updated_at desc
                limit 20
                """, args));

        Map<String, Object> projects = new LinkedHashMap<>();
        projects.put("byType", rows("""
                select ifnull(project_type,'未标记') type, count(*) count, ifnull(sum(project_amount),0) amount,
                       ifnull(sum(purchase_amount),0) purchaseAmount,
                       ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount
                from biz_project
                where deleted=0 and """ + projectPeriod + """
                group by ifnull(project_type,'未标记')
                order by count desc, amount desc
                """, args));
        projects.put("risks", rows("""
                select id, customer_name customerName, project_name projectName, project_type projectType,
                       planned_finish_date plannedFinishDate, current_stage stage, risk_note riskNote, owner_name ownerName
                from biz_project
                where deleted=0 and """ + projectPeriod + """
                  and (ifnull(risk_note,'')<>'' or (actual_finish_date is null and planned_finish_date < curdate()))
                order by planned_finish_date asc, updated_at desc
                limit 20
                """, args));

        Map<String, Object> operatorPatents = new LinkedHashMap<>();
        operatorPatents.put("byCustomer", rows("""
                select ifnull(operator_customer,'未标记') customerName, count(*) count,
                       ifnull(sum(ifnull(order_amount, quote_amount)),0) amount
                from biz_operator_patent
                where deleted=0 and """ + patentPeriod + """
                group by ifnull(operator_customer,'未标记')
                order by count desc, amount desc
                limit 20
                """, args));
        operatorPatents.put("recent", rows("""
                select id, patent_no patentNo, operator_customer customerName, belong_company belongCompany,
                       patent_name patentName, current_progress progress, submit_date submitDate,
                       ifnull(order_amount, quote_amount) amount, owner_name ownerName
                from biz_operator_patent
                where deleted=0 and """ + patentPeriod + """
                order by submit_date desc, updated_at desc
                limit 20
                """, args));

        List<Map<String, Object>> sources = new ArrayList<>();
        sources.add(source("合同中心", "biz_contract.sign_date", "sign_date", "biz_contract", contractPeriod, args));
        sources.add(source("项目台账", "biz_project.order_time/updated_at", "ifnull(order_time, date(updated_at))", "biz_project", projectPeriod, args));
        sources.add(source("运营商专利", "biz_operator_patent.submit_date", "submit_date", "biz_operator_patent", patentPeriod, args));
        sources.add(source("运营大屏", "biz_project dashboard口径", "ifnull(order_time, date(updated_at))", "biz_project", projectPeriod, args));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", Map.of(
                "type", range.type(),
                "mode", range.mode(),
                "label", range.label(),
                "startDate", String.valueOf(range.start()),
                "endDate", String.valueOf(range.endExclusive().minusDays(1))
        ));
        data.put("summary", summary);
        data.put("contracts", contracts);
        data.put("projects", projects);
        data.put("operatorPatents", operatorPatents);
        data.put("dashboard", Map.of(
                "projectAmount", summary.get("dashboardProjectAmount"),
                "purchaseAmount", summary.get("dashboardPurchaseAmount"),
                "netSalesAmount", summary.get("dashboardNetSalesAmount"),
                "paymentAmount", summary.get("dashboardPaymentAmount"),
                "unpaidAmount", summary.get("dashboardUnpaidAmount")
        ));
        data.put("sources", sources);
        data.put("sourceLabel", "合同中心、项目台账、运营商专利、运营大屏");
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return data;
    }

    private Map<String, Object> source(String module, String content, String dateField, String table,
                                       String periodCondition, Object[] args) {
        Map<String, Object> item = new LinkedHashMap<>();
        long total = count("select count(*) from " + table + " where deleted=0 and " + periodCondition, args);
        String lastSync = jdbcTemplate.queryForObject(
                "select date_format(max(updated_at), '%Y-%m-%d %H:%i') from " + table + " where deleted=0 and " + periodCondition,
                String.class, args);
        item.put("module", module);
        item.put("content", content);
        item.put("sourceTable", table);
        item.put("dateField", dateField);
        item.put("count", total);
        item.put("status", total > 0 ? "已校验" : "无本期数据");
        item.put("lastSyncTime", lastSync == null ? "" : lastSync);
        return item;
    }

    private PeriodRange normalizeRange(String type, String period, Integer year, Integer quarter, Integer month,
                                       String startDate, String endDate) {
        LocalDate now = LocalDate.now();
        String normalizedType = "monthly".equalsIgnoreCase(type) ? "monthly" : "weekly";
        if (startDate != null && !startDate.isBlank() && endDate != null && !endDate.isBlank()) {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);
            if (end.isBefore(start)) end = start;
            return new PeriodRange(normalizedType, "custom", start, end.plusDays(1), start + " 至 " + end);
        }
        String normalizedPeriod = period == null ? "year" : period;
        int y = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        if ("monthly".equals(normalizedType) && ("month".equals(normalizedPeriod) || month != null)) {
            int m = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
            LocalDate start = LocalDate.of(y, m, 1);
            return new PeriodRange(normalizedType, "month", start, start.plusMonths(1), y + "年" + m + "月");
        }
        if ("quarter".equals(normalizedPeriod)) {
            int q = quarter == null ? ((now.getMonthValue() - 1) / 3 + 1) : Math.max(1, Math.min(4, quarter));
            LocalDate start = LocalDate.of(y, (q - 1) * 3 + 1, 1);
            return new PeriodRange(normalizedType, "quarter", start, start.plusMonths(3), y + "年第" + q + "季度");
        }
        if ("all".equals(normalizedPeriod)) {
            return new PeriodRange(normalizedType, "all", LocalDate.of(2000, 1, 1), LocalDate.of(2101, 1, 1), "全部数据");
        }
        if ("weekly".equals(normalizedType)) {
            LocalDate start = now.with(DayOfWeek.MONDAY);
            return new PeriodRange(normalizedType, "week", start, start.plusDays(7), start + " 至 " + start.plusDays(6));
        }
        LocalDate start = LocalDate.of(y, 1, 1);
        return new PeriodRange(normalizedType, "year", start, start.plusYears(1), y + "年");
    }

    private long count(String sql, Object... args) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class, args);
        return value == null ? 0L : value;
    }

    private BigDecimal money(String sql, Object... args) {
        BigDecimal value = jdbcTemplate.queryForObject(sql, BigDecimal.class, args);
        return value == null ? BigDecimal.ZERO : value;
    }

    private List<Map<String, Object>> rows(String sql, Object... args) {
        return jdbcTemplate.queryForList(sql, args);
    }

    private Map<String, Object> currentUser(HttpServletRequest request) {
        String auth = request.getHeader("Authorization");
        if (auth == null || !auth.startsWith("Bearer ")) return null;
        return authService.userByToken(auth.substring(7));
    }

    private void addColumn(String table, String column, String definition) {
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.columns
                where table_schema = database() and table_name=? and column_name=?
                """, Integer.class, table, column);
        if (exists == null || exists == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> map(Object value) {
        if (value instanceof Map<?, ?>) return (Map<String, Object>) value;
        if (value instanceof String text && !text.isBlank()) return parseJsonMap(text);
        return Map.of();
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> list(Object value) {
        return value instanceof List<?> ? (List<Map<String, Object>>) value : List.of();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonMap(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            Object value = objectMapper.readValue(json, Object.class);
            return value instanceof Map<?, ?> ? (Map<String, Object>) value : Map.of();
        } catch (Exception ignored) {
            return Map.of();
        }
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private long number(Object value) {
        if (value == null) return 0L;
        if (value instanceof Number number) return number.longValue();
        try {
            return new BigDecimal(String.valueOf(value)).longValue();
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private String val(Map<String, Object> body, String key) {
        return val(body, key, "");
    }

    private String val(Map<String, Object> body, String key, String fallback) {
        Object value = body.get(key);
        return value == null ? fallback : String.valueOf(value);
    }

    private Object nullableDate(String value) {
        if (value == null || value.isBlank()) return null;
        return value;
    }

    private record PeriodRange(String type, String mode, LocalDate start, LocalDate endExclusive, String label) {}
}
