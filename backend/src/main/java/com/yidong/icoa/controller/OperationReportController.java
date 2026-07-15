package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.AiChatService;
import com.yidong.icoa.service.NotificationService;
import com.yidong.icoa.service.OperationReportService;
import com.yidong.icoa.service.OperationReportService.PeriodRange;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTShd;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTTcPr;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTTblWidth;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.STTblWidth;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.security.MessageDigest;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.imageio.ImageIO;

@RestController
@RequestMapping({"/api/reports", "/api/operation-tracking"})
public class OperationReportController {
    private static final String SALES_DAILY_SUMMARY_REPORT_TYPE = "工作日报汇总";
    private static final String SALES_DAILY_AI_REPORT_TYPE = "销售顾问日报AI汇总";
    private static final Set<String> SUPPORTED_REPORT_TYPES = new java.util.LinkedHashSet<>(java.util.Arrays.asList("周报", "月报", "运营周报", "运营月报", "工作周报", "公司规划", "周计划", "月计划", "公司运营周报", "公司运营月报", "公司工作周报", "公司运营规划", SALES_DAILY_SUMMARY_REPORT_TYPE, SALES_DAILY_AI_REPORT_TYPE));
    private static final DateTimeFormatter EXPORT_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final long WEATHER_CACHE_TTL_MS = 30L * 60L * 1000L;
    private static final String DEFAULT_WEATHER_CITY = "\u897f\u5b89";
    private static final double DEFAULT_WEATHER_LAT = 34.2583D;
    private static final double DEFAULT_WEATHER_LON = 108.9286D;

    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;
    private final AiChatService aiChatService;
    private final NotificationService notificationService;
    private final OperationReportService reportService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;
    private final Map<String, CachedWeather> weatherCache = new ConcurrentHashMap<>();
    private final Map<String, Object> workDailySaveLocks = new ConcurrentHashMap<>();

    public OperationReportController(JdbcTemplate jdbcTemplate, AuthService authService,
                                     AiChatService aiChatService, ObjectMapper objectMapper,
                                     OperationReportService reportService,
                                     NotificationService notificationService,
                                     PlatformTransactionManager transactionManager) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
        this.aiChatService = aiChatService;
        this.objectMapper = objectMapper;
        this.reportService = reportService;
        this.notificationService = notificationService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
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
                  status varchar(32) not null default '鑽夌',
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
        addColumn("biz_operation_report", "sub_category", "varchar(32) default null");
        addColumn("biz_operation_report", "source_label", "varchar(255) default null");
        addColumn("biz_operation_report", "source_snapshot_json", "text default null");
        addColumn("biz_operation_report", "ai_analysis", "text default null");
        addColumn("biz_operation_report", "evidence_prompt_json", "text default null");
        addColumn("biz_operation_report", "regenerate_count", "int not null default 0");
        addColumn("biz_operation_report", "last_regenerated_at", "datetime default null");
        addColumn("biz_operation_report", "generated_at", "datetime default null");
        addColumn("biz_operation_report", "generated_by", "bigint default null");
        addColumn("biz_operation_report", "generated_by_name", "varchar(100) default null");
        jdbcTemplate.update("""
                update biz_operation_report
                set owner_id=generated_by, owner_name=coalesce(generated_by_name, owner_name)
                where report_type in ('工作周报','公司工作周报')
                  and generated_by is not null
                  and (owner_id is null or owner_id=0)
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_operation_report_stat_snapshot (
                  id bigint primary key auto_increment,
                  report_type varchar(32) not null,
                  period_label varchar(100) not null,
                  period_start date not null,
                  period_end date not null,
                  generated_by bigint default null,
                  generated_by_name varchar(100) default null,
                  snapshot_json mediumtext not null,
                  created_at datetime not null default current_timestamp,
                  index idx_report_stat_type_period (report_type, period_label),
                  index idx_report_stat_time (created_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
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
                  target_count int default null,
                  actual_count int default null,
                  connected_count int default null,
                  completed_content text,
                  remark text,
                  plan_finish_date date default null,
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  finalized_at datetime default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_work_daily_period (period_label),
                  index idx_work_daily_owner (owner_id),
                  index idx_work_daily_day (work_day)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_work_daily", "target_count", "int default null");
        addColumn("biz_work_daily", "actual_count", "int default null");
        addColumn("biz_work_daily", "connected_count", "int default null");
        addColumn("biz_work_daily", "remark", "text");
        addColumn("biz_work_daily", "finalized_at", "datetime default null");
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
                ('reports:view','鍛ㄦ姤鏈堟姤鏌ョ湅','menu',null,'GET:/api/reports/**',87),
                ('reports:write','鍛ㄦ姤鏈堟姤缁存姢','button','reports:view','POST:/api/reports/**;PUT:/api/reports/**;DELETE:/api/reports/**',88),
                ('reports:export','鎶ュ憡瀵煎嚭','button','reports:view','GET:/api/reports/**/export/word',89),
                ('operationTracking:view','杩愯惀浜嬪姟璺熻釜鏌ョ湅','menu',null,'GET:/api/operation-tracking/**',90),
                ('operationTracking:write','杩愯惀浜嬪姟璺熻釜缁存姢','button','operationTracking:view','POST:/api/operation-tracking/**;PUT:/api/operation-tracking/**;DELETE:/api/operation-tracking/**',91),
                ('operationTracking:export','杩愯惀浜嬪姟璺熻釜瀵煎嚭','button','operationTracking:view','GET:/api/operation-tracking/**/export/**',92)
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('super_admin','reports:view'),('super_admin','reports:write'),('super_admin','reports:export'),
                ('operation_manager','reports:view'),('operation_manager','reports:write'),('operation_manager','reports:export'),
                ('super_admin','operationTracking:view'),('super_admin','operationTracking:write'),('super_admin','operationTracking:export'),
                ('operation_manager','operationTracking:view'),('operation_manager','operationTracking:write'),('operation_manager','operationTracking:export')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('sales_consultant','operationTracking:view'),
                ('sales_consultant','operationTracking:write'),
                ('sales_consultant','operationTracking:export')
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code='sales_consultant'
                  and perm_code in ('reports:view','reports:write','reports:export','reports:create','reports:update','reports:delete')
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code like 'reports:%'");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code like 'operationTracking:%'");
        // 鎵归噺鎿嶄綔澶囦唤涓庨獙璇佺浉鍏宠〃
        jdbcTemplate.execute("""
                create table if not exists report_backups (
                  id bigint primary key auto_increment,
                  backup_batch_id varchar(64) not null,
                  report_id bigint not null,
                  report_data longtext not null,
                  report_name varchar(255) not null,
                  backup_reason varchar(50) not null default 'BATCH_DELETE',
                  operator_id bigint not null,
                  operator_name varchar(100) not null,
                  admin_id bigint not null,
                  admin_name varchar(100) not null,
                  data_size int not null default 0,
                  created_at datetime not null default current_timestamp,
                  index idx_batch (backup_batch_id),
                  index idx_report (report_id),
                  index idx_name (report_name),
                  index idx_time (created_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("report_backups", "target_type", "varchar(50) not null default 'REPORT'");
        jdbcTemplate.execute("""
                create table if not exists admin_verify_tokens (
                  id bigint primary key auto_increment,
                  token varchar(128) not null,
                  admin_id bigint not null,
                  admin_name varchar(100) not null,
                  operator_id bigint not null,
                  used tinyint not null default 0,
                  expires_at datetime not null,
                  created_at datetime not null default current_timestamp,
                  unique index uk_token (token),
                  index idx_expires (expires_at),
                  index idx_used (used)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("admin_verify_tokens", "operation_type", "varchar(80) default null");
        addColumn("admin_verify_tokens", "target_type", "varchar(50) default null");
        addColumn("admin_verify_tokens", "target_ids_hash", "varchar(64) default null");
        jdbcTemplate.execute("""
                create table if not exists sys_audit_log (
                  id bigint primary key auto_increment,
                  action varchar(50) not null,
                  target_type varchar(50) not null,
                  target_ids text,
                  backup_batch_id varchar(64) default null,
                  operator_id bigint not null,
                  operator_name varchar(100) not null,
                  admin_id bigint default null,
                  admin_name varchar(100) default null,
                  summary varchar(500) not null,
                  result varchar(20) not null default 'SUCCESS',
                  error_message text default null,
                  ip_address varchar(45) default null,
                  user_agent varchar(500) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_action (action),
                  index idx_time (created_at),
                  index idx_operator (operator_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        // 鎵归噺鎿嶄綔鏉冮檺
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('reports:batch','鎵归噺鎶ヨ〃鎿嶄綔','button','reports:view','POST:/api/reports/batch-*;POST:/api/reports/verify-admin',93),
                ('operationTracking:batch','杩愯惀鎵归噺鎿嶄綔','button','operationTracking:view','POST:/api/operation-tracking/batch-*;POST:/api/operation-tracking/verify-admin',94),
                ('system:backup','鏁版嵁澶囦唤绠＄悊','menu','system:view','GET:/api/system/backups/**;POST:/api/system/backups/**;DELETE:/api/system/backups/**',99)
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code in ('reports:batch','operationTracking:batch','system:backup')");
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select role_code, perm_code
                from (
                  select 'super_admin' as role_code, perm_code
                  from sys_permission
                  where perm_code in ('reports:batch','operationTracking:batch')
                  union all
                  select 'operation_manager' as role_code, perm_code
                  from sys_permission
                  where perm_code in ('reports:batch','operationTracking:batch')
                ) p
                """);
        // 浠?system_admin 鍙巿鏉冩壒閲忔搷浣滃拰璁块棶鏁版嵁澶囦唤涓撳尯
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(required = false) String type,
                                                       HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (isSalesConsultant(user)) {
            if (type != null && !type.isBlank() && !"工作周报".equals(type)) {
                return ApiResponse.ok(List.of());
            }
            return ApiResponse.ok(jdbcTemplate.queryForList("""
                    select id, title, report_type as type, period_label as period, owner_name as owner, status,
                           report_scope as scope, source_label,
                           date_format(generated_at, '%Y-%m-%d %H:%i') as `generated`,
                           date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                    from biz_operation_report
                    where deleted=0 and report_type='工作周报' and owner_id=?
                    order by updated_at desc
                    limit 300
                    """, user.get("id")));
        }
        if (type == null || type.isBlank()) {
            if (!isOperator(user)) {
                return ApiResponse.ok(jdbcTemplate.queryForList("""
                        select id, title, report_type as type, period_label as period, owner_name as owner, status,
                               report_scope as scope, source_label,
                               date_format(generated_at, '%Y-%m-%d %H:%i') as `generated`,
                               date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                        from biz_operation_report
                        where deleted=0 and report_type not in (?, ?)
                        order by updated_at desc
                        limit 300
                        """, SALES_DAILY_SUMMARY_REPORT_TYPE, SALES_DAILY_AI_REPORT_TYPE));
            }
            return ApiResponse.ok(jdbcTemplate.queryForList("""
                    select id, title, report_type as type, period_label as period, owner_name as owner, status,
                           report_scope as scope, source_label,
                           date_format(generated_at, '%Y-%m-%d %H:%i') as `generated`,
                           date_format(updated_at, '%Y-%m-%d %H:%i') as updated, content
                    from biz_operation_report
                    where deleted=0
                    order by updated_at desc
                    limit 300
                    """));
        }
        if (isSalesDailySavedReportType(type) && !isOperator(user)) {
            return ApiResponse.ok(List.of());
        }
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, title, report_type as type, period_label as period, owner_name as owner, status,
                       report_scope as scope, source_label,
                       date_format(generated_at, '%Y-%m-%d %H:%i') as `generated`,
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
        if (!isSystemAdmin(user) && !isOperator(user)) {
            return ApiResponse.forbidden("operation report stats are only available to operation roles");
        }
        try {
            PeriodRange range = normalizeRange(type, period, year, quarter, month, startDate, endDate);
            Map<String, Object> stats = reportService.buildOperationStats(range);
            persistOperationStatsSnapshot(range, stats, user);
            return ApiResponse.ok(stats);
        } catch (Exception e) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("error", e.getMessage());
            fallback.put("summary", Map.of());
            fallback.put("sources", List.of());
            fallback.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
            return ApiResponse.ok(fallback);
        }
    }

    // ======================== New dedicated weekly/monthly endpoints ========================

    @GetMapping("/weekly-stats")
    public ApiResponse<Map<String, Object>> weeklyStats(
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user)) {
            return ApiResponse.forbidden("operation report stats are only available to operation roles");
        }
        try {
            PeriodRange range = reportService.normalizeWeekly(startDate, endDate);
            Map<String, Object> stats = reportService.buildWeeklyStats(range);
            persistOperationStatsSnapshot(range, stats, user);
            return ApiResponse.ok(stats);
        } catch (Exception e) {
            return ApiResponse.ok(fallbackError(e, "weekly"));
        }
    }

    @GetMapping("/monthly-stats")
    public ApiResponse<Map<String, Object>> monthlyStats(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user)) {
            return ApiResponse.forbidden("operation report stats are only available to operation roles");
        }
        try {
            PeriodRange range = reportService.normalizeMonthly(year, month);
            Map<String, Object> stats = reportService.buildMonthlyStats(range);
            persistOperationStatsSnapshot(range, stats, user);
            return ApiResponse.ok(stats);
        } catch (Exception e) {
            return ApiResponse.ok(fallbackError(e, "monthly"));
        }
    }

    @GetMapping("/staff-work-weeklies")
    public ApiResponse<List<Map<String, Object>>> staffWorkWeeklies(
            @RequestParam(required = false) String periodLabel,
            HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user) && !isOperator(user)) {
            return ApiResponse.forbidden("operation report stats are only available to operation roles");
        }
        return ApiResponse.ok(reportService.aggregateStaffWorkWeeklies(periodLabel));
    }

    @GetMapping("/work-report-owners")
    public ApiResponse<List<Map<String, Object>>> workReportOwners(HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!canManageAllWorkReports(user)) return ApiResponse.forbidden("forbidden");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select distinct u.id, u.real_name, u.username
                from sys_user u
                left join sys_user_role ur on ur.user_id=u.id
                where ifnull(u.status,'enabled')='enabled'
                  and (u.role_code='sales_consultant' or ur.role_code='sales_consultant')
                order by u.real_name, u.id
                """));
    }

    @GetMapping("/work-daily")
    public ApiResponse<List<Map<String, Object>>> workDaily(@RequestParam String period,
                                                            @RequestParam(required = false) Long ownerId,
                                                            HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        boolean privileged = canManageAllWorkReports(user);
        Long effectiveOwnerId = privileged && ownerId != null ? ownerId : number(user.get("id"));
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, work_day as day, row_no as no, project,
                       target_count as target, actual_count as actual, connected_count as connected,
                       completed_content as content, remark,
                       date_format(plan_finish_date, '%Y-%m-%d') as due,
                       owner_id, owner_name, finalized_at is not null as saved,
                       date_format(finalized_at, '%Y-%m-%d %H:%i') as saved_at,
                       date_format(updated_at, '%Y-%m-%d %H:%i') as updated
                from biz_work_daily
                where deleted=0 and period_label=? and owner_id=?
                order by field(work_day,'周一','周二','周三','周四','周五','周六','周日'), row_no, id
                """, period, effectiveOwnerId));
    }

    @GetMapping("/sales-daily")
    public ApiResponse<Map<String, Object>> salesDaily(@RequestParam String period,
                                                       @RequestParam String day,
                                                       @RequestParam(required = false) String date,
                                                       HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!canViewSalesDaily(user)) return ApiResponse.forbidden("forbidden");
        Map<String, Object> data = buildSalesDailyData(period, day, date);
        return ApiResponse.ok(data);
    }

    @DeleteMapping("/sales-daily")
    public ApiResponse<Object> deleteSalesDaily(@RequestParam String period,
                                                @RequestParam String day,
                                                @RequestParam Long ownerId,
                                                HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isOperator(user)) return ApiResponse.forbidden("only operation manager can delete sales daily reports");
        int updated = jdbcTemplate.update("""
                update biz_work_daily
                set deleted=1
                where period_label=? and work_day=? and owner_id=?
                """, period, day, ownerId);
        audit(null, "delete_sales_daily", "delete sales consultant daily report", user, request);
        return ApiResponse.ok(Map.of("deleted", updated, "ownerId", ownerId));
    }

    @PostMapping("/sales-daily/remind")
    public ApiResponse<Map<String, Object>> remindSalesDaily(@RequestBody Map<String, Object> body,
                                                             HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!canManageAllWorkReports(user)) return ApiResponse.forbidden("only operation manager or admins can remind sales consultants");
        String period = val(body, "period");
        String day = val(body, "day");
        LocalDate date = parseLocalDate(val(body, "date"));
        if (period.isBlank() || day.isBlank() || date == null) return ApiResponse.badRequest("period, day and date required");
        List<Long> ownerIds = extractLongIds(body.get("ownerIds"));
        Long singleOwnerId = nullableLong(body.get("ownerId"));
        if (ownerIds.isEmpty() && singleOwnerId != null) ownerIds.add(singleOwnerId);
        if (ownerIds.isEmpty()) return ApiResponse.badRequest("please select sales consultants");
        String remark = val(body, "remark", "你今天的销售顾问日报尚未提交，请尽快补充并保存。");

        int sent = 0;
        int skippedSubmitted = 0;
        int skippedRecent = 0;
        for (Long ownerId : ownerIds) {
            List<Map<String, Object>> owners = jdbcTemplate.queryForList("""
                    select distinct u.id, u.real_name, u.username
                    from sys_user u
                    left join sys_user_role ur on ur.user_id=u.id
                    where u.id=? and ifnull(u.status,'enabled')='enabled'
                      and (u.role_code='sales_consultant' or ur.role_code='sales_consultant')
                    """, ownerId);
            if (owners.isEmpty()) continue;
            Integer submitted = jdbcTemplate.queryForObject("""
                    select count(*) from biz_work_daily
                    where deleted=0 and period_label=? and work_day=? and owner_id=? and finalized_at is not null
                    """, Integer.class, period, day, ownerId);
            if (submitted != null && submitted > 0) {
                skippedSubmitted++;
                continue;
            }
            Map<String, Object> owner = owners.get(0);
            int affected = notificationService.createSalesDailyReminder(
                    ownerId,
                    String.valueOf(owner.get("real_name") == null ? owner.get("username") : owner.get("real_name")),
                    nullableLong(user.get("id")),
                    String.valueOf(user.get("real_name")),
                    date,
                    period,
                    day,
                    remark,
                    "manual"
            );
            if (affected > 0) sent++;
            else skippedRecent++;
        }
        return ApiResponse.ok(Map.of(
                "sent", sent,
                "skippedSubmitted", skippedSubmitted,
                "skippedRecent", skippedRecent
        ));
    }

    @GetMapping("/sales-daily/export/word")
    public void exportSalesDailyWord(@RequestParam String period,
                                     @RequestParam String day,
                                     @RequestParam(required = false) String date,
                                     HttpServletRequest request,
                                     HttpServletResponse response) throws Exception {
        Map<String, Object> user = currentUser(request);
        if (user == null || !canViewSalesDaily(user)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        Map<String, Object> data = buildSalesDailyData(period, day, date);
        String title = "工作日报汇总-" + String.valueOf(data.getOrDefault("date", day));
        response.setContentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''"
                + URLEncoder.encode(title + ".docx", StandardCharsets.UTF_8).replace("+", "%20"));
        try (XWPFDocument document = new XWPFDocument()) {
            addParagraph(document, title, true, 20, ParagraphAlignment.CENTER);
            addParagraph(document, "周期：" + period + "　日期：" + String.valueOf(data.get("date")) + "　导出时间：" + LocalDateTime.now().format(EXPORT_TIME), false, 10, ParagraphAlignment.CENTER);
            addParagraph(document, "", false, 8, ParagraphAlignment.LEFT);

            Map<String, Object> summary = map(data.get("summary"));
            XWPFTable summaryTable = document.createTable(2, 6);
            styleTable(summaryTable, "E5E7EB", "1F2937", 10);
            String[] summaryHeaders = {"应提交", "已提交", "未提交", "电话", "接通率", "意向客户"};
            String[] summaryValues = {
                    String.valueOf(summary.getOrDefault("total", 0)),
                    String.valueOf(summary.getOrDefault("submitted", 0)),
                    String.valueOf(summary.getOrDefault("missing", 0)),
                    summary.getOrDefault("callActual", 0) + "/" + summary.getOrDefault("callTarget", 0),
                    String.valueOf(summary.getOrDefault("callRate", "0%")),
                    summary.getOrDefault("intentActual", 0) + "/" + summary.getOrDefault("intentTarget", 0)
            };
            for (int i = 0; i < summaryHeaders.length; i++) {
                setCell(summaryTable.getRow(0).getCell(i), summaryHeaders[i], true, "FFFFFF", "2563EB", 10);
                setCell(summaryTable.getRow(1).getCell(i), summaryValues[i], false, "1F2937", "F8FAFC", 10);
            }
            addParagraph(document, "", false, 8, ParagraphAlignment.LEFT);
            addStyledHeading(document, "一、AI汇总", 15);
            for (String line : salesDailyAnalysis(data).split("\\n")) {
                if (!line.isBlank()) addParagraph(document, line, false, 10, ParagraphAlignment.LEFT);
            }
            addStyledHeading(document, "二、销售顾问明细", 15);
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> rows = (List<Map<String, Object>>) data.getOrDefault("rows", List.of());
            XWPFTable table = document.createTable(rows.size() + 1, 8);
            styleTable(table, "E5E7EB", "1F2937", 9);
            String[] headers = {"销售顾问", "状态", "电话", "接通率", "意向", "微信", "其他事项", "更新时间"};
            for (int i = 0; i < headers.length; i++) setCell(table.getRow(0).getCell(i), headers[i], true, "FFFFFF", "374151", 9);
            for (int r = 0; r < rows.size(); r++) {
                Map<String, Object> row = rows.get(r);
                String bg = r % 2 == 0 ? "FFFFFF" : "F9FAFB";
                XWPFTableRow tr = table.getRow(r + 1);
                setCell(tr.getCell(0), String.valueOf(row.get("ownerName")), true, "1F2937", bg, 9);
                setCell(tr.getCell(1), String.valueOf(row.get("status")), false, "1F2937", bg, 9);
                setCell(tr.getCell(2), row.get("callActual") + "/" + row.get("callTarget"), false, "1F2937", bg, 9);
                setCell(tr.getCell(3), String.valueOf(row.get("callRate")), false, "1F2937", bg, 9);
                setCell(tr.getCell(4), row.get("intentActual") + "/" + row.get("intentTarget"), false, "1F2937", bg, 9);
                setCell(tr.getCell(5), row.get("wechatActual") + "/" + row.get("wechatTarget"), false, "1F2937", bg, 9);
                setCell(tr.getCell(6), String.valueOf(row.getOrDefault("otherText", "")), false, "4B5563", bg, 9);
                setCell(tr.getCell(7), String.valueOf(row.getOrDefault("updated", "")), false, "4B5563", bg, 9);
            }
            document.write(response.getOutputStream());
        }
    }

    @GetMapping("/sales-daily/export/pdf")
    public void exportSalesDailyPdf(@RequestParam String period,
                                    @RequestParam String day,
                                    @RequestParam(required = false) String date,
                                    HttpServletRequest request,
                                    HttpServletResponse response) throws Exception {
        Map<String, Object> user = currentUser(request);
        if (user == null || !canViewSalesDaily(user)) {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        Map<String, Object> data = buildSalesDailyData(period, day, date);
        String title = "工作日报汇总-" + String.valueOf(data.getOrDefault("date", day));
        StringBuilder text = new StringBuilder();
        text.append(title).append("\n\n");
        text.append("周期：").append(period).append("\n");
        text.append("日期：").append(data.get("date")).append("\n");
        text.append("导出时间：").append(LocalDateTime.now().format(EXPORT_TIME)).append("\n\n");
        text.append("AI汇总\n").append(salesDailyAnalysis(data)).append("\n\n");
        text.append("销售顾问明细\n");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> rows = (List<Map<String, Object>>) data.getOrDefault("rows", List.of());
        for (Map<String, Object> row : rows) {
            text.append(row.get("ownerName")).append("  ")
                    .append(row.get("status")).append("  电话 ")
                    .append(row.get("callActual")).append("/").append(row.get("callTarget"))
                    .append("  接通率 ").append(row.get("callRate"))
                    .append("  意向 ").append(row.get("intentActual")).append("/").append(row.get("intentTarget"))
                    .append("  微信 ").append(row.get("wechatActual")).append("/").append(row.get("wechatTarget"))
                    .append("\n");
        }
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''"
                + URLEncoder.encode(title + ".pdf", StandardCharsets.UTF_8).replace("+", "%20"));
        response.getOutputStream().write(simpleChinesePdf(text.toString()));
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
        if (hasWeatherTemperature(days)) {
            weatherCache.put(cacheKey, new CachedWeather(data, now));
        }
        return ApiResponse.ok(data);
    }

    @PostMapping("/work-daily/batch")
    public ApiResponse<Object> saveWorkDaily(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        String period = val(body, "period");
        if (period.isBlank()) return ApiResponse.badRequest("period required");
        String requestedDay = val(body, "day");
        boolean privileged = canManageAllWorkReports(user);
        Long requestedOwnerId = nullableLong(body.get("ownerId"));
        Long ownerId = privileged && requestedOwnerId != null ? requestedOwnerId : number(user.get("id"));
        String ownerName = String.valueOf(user.get("real_name"));
        if (privileged && !String.valueOf(ownerId).equals(String.valueOf(user.get("id")))) {
            List<Map<String, Object>> owners = jdbcTemplate.queryForList(
                    "select real_name from sys_user where id=? and ifnull(status,'enabled')='enabled'", ownerId);
            if (owners.isEmpty()) return ApiResponse.badRequest("selected consultant not found");
            ownerName = String.valueOf(owners.get(0).get("real_name"));
        }
        if (!privileged && requestedDay.isBlank()) {
            return ApiResponse.badRequest("销售顾问请按日期保存日报");
        }
        if (!privileged) {
            Integer finalized = jdbcTemplate.queryForObject("""
                    select count(*) from biz_work_daily
                    where deleted=0 and period_label=? and work_day=? and owner_id=? and finalized_at is not null
                    """, Integer.class, period, requestedDay, ownerId);
            if (finalized != null && finalized > 0) {
                return ApiResponse.forbidden("该日报已保存，销售顾问不可再次修改");
            }
        }
        Map<String, Map<String, Object>> uniqueRows = new LinkedHashMap<>();
        for (Map<String, Object> row : list(body.get("rows"))) {
            String day = val(row, "day");
            String project = val(row, "project");
            if (day.isBlank() || project.isBlank() || (!requestedDay.isBlank() && !requestedDay.equals(day))) continue;
            uniqueRows.put(day + "\u0000" + project, row);
        }
        final String savedOwnerName = ownerName;
        String lockKey = period + "\u0000" + requestedDay + "\u0000" + ownerId;
        Object saveLock = workDailySaveLocks.computeIfAbsent(lockKey, ignored -> new Object());
        try {
            synchronized (saveLock) {
                Map<String, Object> result = transactionTemplate.execute(status -> {
                    if (requestedDay.isBlank()) {
                        jdbcTemplate.update("update biz_work_daily set deleted=1 where period_label=? and owner_id=?", period, ownerId);
                    } else {
                        jdbcTemplate.update("update biz_work_daily set deleted=1 where period_label=? and work_day=? and owner_id=?",
                                period, requestedDay, ownerId);
                    }
                    int saved = 0;
                    for (Map<String, Object> row : uniqueRows.values()) {
                        String rowDay = val(row, "day");
                        String project = val(row, "project");
                        jdbcTemplate.update("""
                                insert into biz_work_daily(period_label, work_day, row_no, project, target_count,
                                  actual_count, connected_count, completed_content, remark, plan_finish_date, owner_id, owner_name, finalized_at)
                                values(?,?,?,?,?,?,?,?,?,?,?,?,now())
                                """, period, rowDay, number(row.get("no")), project, nullableNumber(row.get("target")),
                                nullableNumber(row.get("actual")), nullableNumber(row.get("connected")), val(row, "content"), val(row, "remark"),
                                nullableDate(val(row, "due")), ownerId, savedOwnerName);
                        saved++;
                    }
                    return Map.of("saved", saved, "day", requestedDay, "ownerId", ownerId);
                });
                return ApiResponse.ok(result == null ? Map.of("saved", 0, "day", requestedDay, "ownerId", ownerId) : result);
            }
        } finally {
            workDailySaveLocks.remove(lockKey, saveLock);
        }
    }

    @GetMapping("/next-week-plan")
    public ApiResponse<List<Map<String, Object>>> nextWeekPlan(@RequestParam String period, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (isSalesConsultant(user)) return ApiResponse.forbidden("sales consultants cannot view company plan");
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
        if (user == null) return ApiResponse.unauthorized("login expired");
        String type = val(body, "type");
        ApiResponse<Object> validation = validateWrite(type, user, false, null);
        if (validation != null) return validation;

        String title = val(body, "title");
        String period = val(body, "period");
        ApiResponse<Object> dataValidation = validateDataSnapshot(type, val(body, "sourceSnapshot"));
        if (dataValidation != null) return dataValidation;
        if (title.isBlank() || period.isBlank()) return ApiResponse.badRequest("title and period required");
        Object ownerId = reportOwnerId(type, user);
        String ownerName = reportOwnerName(type, user);
        Long requestedOwnerId = nullableLong(body.get("ownerId"));
        if (("工作周报".equals(type) || "公司工作周报".equals(type))
                && canManageAllWorkReports(user) && requestedOwnerId != null) {
            List<Map<String, Object>> owners = jdbcTemplate.queryForList(
                    "select id, real_name from sys_user where id=? and ifnull(status,'enabled')='enabled'", requestedOwnerId);
            if (owners.isEmpty()) return ApiResponse.badRequest("selected consultant not found");
            ownerId = owners.get(0).get("id");
            ownerName = String.valueOf(owners.get(0).get("real_name"));
        }

        jdbcTemplate.update("""
                insert into biz_operation_report(title, report_type, period_label, report_scope, content, status,
                  owner_id, owner_name, source_label, source_snapshot_json, generated_at, generated_by, generated_by_name, deleted)
                values(?,?,?,?,?,?,?,?,?, ?, now(), ?, ?, 0)
                on duplicate key update
                  content = values(content),
                  status = values(status),
                  source_snapshot_json = values(source_snapshot_json),
                  generated_at = values(generated_at),
                  generated_by = values(generated_by),
                  generated_by_name = values(generated_by_name),
                  updated_at = now()
                """, title, type, period, val(body, "scope"), val(body, "content"), val(body, "status", "草稿"),
                ownerId, ownerName, sourceLabel(type), val(body, "sourceSnapshot"),
                user.get("id"), user.get("real_name"));
        return ApiResponse.ok(Map.of("saved", true));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select owner_id, report_type from biz_operation_report where id=? and deleted=0", id);
        if (rows.isEmpty()) return ApiResponse.fail("report not found");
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
                val(body, "sourceSnapshot"), val(body, "sourceSnapshot"), val(body, "sourceSnapshot"), val(body, "sourceSnapshot"), user.get("id"),
                val(body, "sourceSnapshot"), user.get("real_name"), id);
        return ApiResponse.ok(Map.of("updated", true));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select report_type from biz_operation_report where id=? and deleted=0", id);
        if (rows.isEmpty()) return ApiResponse.fail("report not found");
        String type = String.valueOf(rows.get(0).get("report_type"));
        if (isSalesDailySavedReportType(type)) {
            if (!isOperator(user)) return ApiResponse.forbidden("only operation managers can delete sales daily summary reports");
        } else if (!isSystemAdmin(user)) {
            return ApiResponse.forbidden("only system admins can delete reports");
        }
        softDeleteReport(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    // ======================== 鎵归噺鎿嶄綔涓庣鐞嗛獙璇?========================

    @PostMapping("/verify-admin")
    public ApiResponse<Map<String, Object>> verifyAdmin(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        String username = val(body, "username");
        String password = val(body, "password");
        String operationType = val(body, "operationType");
        String targetType = val(body, "targetType");
        String targetIdsHash = idsHash(extractLongIds(body.get("targetIds")));
        if (username.isBlank() || password.isBlank()) return ApiResponse.badRequest("admin username and password required");

        String ip = clientIp(request);
        Long failCount = jdbcTemplate.queryForObject(
                "select count(*) from sys_audit_log where action='VERIFY_ADMIN' and result='FAILURE' and ip_address=? and created_at > date_sub(now(), interval 5 minute)",
                Long.class, ip);
        if (failCount != null && failCount >= 5) return ApiResponse.fail("too many failed attempts, please try later");

        List<Map<String, Object>> adminRows = jdbcTemplate.queryForList(
                "select id, username, password, real_name, role_code, status from sys_user where username=? and status='enabled'", username);
        if (adminRows.isEmpty()) {
            auditLog(null, "VERIFY_ADMIN", "USER", "[]", null, user, null, "admin verification failed: account not found", "FAILURE", "bad credentials", request);
            return ApiResponse.fail("admin account or password error");
        }
        Map<String, Object> admin = adminRows.get(0);
        if (!com.yidong.icoa.util.PasswordUtil.matches(password, String.valueOf(admin.get("password")))) {
            auditLog(null, "VERIFY_ADMIN", "USER", "[]", null, user, admin, "admin verification failed: bad password", "FAILURE", "bad credentials", request);
            return ApiResponse.fail("admin account or password error");
        }

        String role = String.valueOf(admin.get("role_code"));
        boolean allowed = "system_admin".equals(role) || "admin".equals(String.valueOf(admin.get("username")));
        if (!allowed) {
            auditLog(null, "VERIFY_ADMIN", "USER", "[]", null, user, admin, "admin verification failed: role=" + role, "FAILURE", "not system admin", request);
            return ApiResponse.fail("only system administrator can authorize this operation");
        }

        String token = UUID.randomUUID().toString().replace("-", "");
        jdbcTemplate.update(
                "insert into admin_verify_tokens(token, admin_id, admin_name, operator_id, operation_type, target_type, target_ids_hash, used, expires_at) values(?,?,?,?,?,?,?,0,date_add(now(), interval 5 minute))",
                token, admin.get("id"), admin.get("real_name"), user.get("id"), operationType, targetType, targetIdsHash);
        auditLog(null, "VERIFY_ADMIN", "USER", "[]", null, user, admin, "admin verified", "SUCCESS", null, request);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("confirmToken", token);
        result.put("adminName", String.valueOf(admin.get("real_name")));
        result.put("expiresIn", 300);
        return ApiResponse.ok(result);
    }

    @PostMapping("/batch-delete")
    public ApiResponse<Map<String, Object>> batchDelete(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user)) return ApiResponse.forbidden("only system admins can batch delete reports");
        List<Long> reportIds = extractLongIds(body.get("reportIds"));
        if (reportIds.isEmpty()) return ApiResponse.badRequest("please select reports");
        if (reportIds.size() > 1000) return ApiResponse.badRequest("max 1000 records per operation");

        Map<String, Object> admin = consumeAdminToken(val(body, "confirmToken"), "operation-report-batch-delete", "REPORT", reportIds, user);
        String backupBatchId = backupReports(reportIds, "BATCH_DELETE", user, admin);
        int deleted = 0;
        for (Long reportId : reportIds) {
            int affected = softDeleteReport(reportId);
            if (affected > 0) deleted++;
        }
        auditLog(null, "BATCH_DELETE", "REPORT", toJson(reportIds), backupBatchId, user, admin,
                "batch delete reports " + deleted, "SUCCESS", null, request);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("deletedCount", deleted);
        result.put("backedUpCount", reportIds.size());
        result.put("backupBatchId", backupBatchId);
        return ApiResponse.ok(result);
    }

    @PostMapping("/batch-update")
    public ApiResponse<Map<String, Object>> batchUpdate(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!isSystemAdmin(user)) return ApiResponse.forbidden("only system admins can batch update reports");
        List<Long> reportIds = extractLongIds(body.get("reportIds"));
        if (reportIds.isEmpty()) return ApiResponse.badRequest("please select reports");
        if (reportIds.size() > 1000) return ApiResponse.badRequest("max 1000 records per operation");
        Map<String, Object> updateFields = map(body.get("updateFields"));
        if (updateFields.isEmpty()) return ApiResponse.badRequest("no fields to update");

        Map<String, Object> admin = consumeAdminToken(val(body, "confirmToken"), "operation-report-batch-update", "REPORT", reportIds, user);
        String backupBatchId = backupReports(reportIds, "BATCH_UPDATE", user, admin);
        Set<String> allowedFields = Set.of("title", "period_label", "report_scope", "content", "status");
        int updated = 0;
        for (Long reportId : reportIds) {
            StringBuilder setClause = new StringBuilder("set updated_at=now()");
            List<Object> params = new ArrayList<>();
            for (Map.Entry<String, Object> entry : updateFields.entrySet()) {
                if (!allowedFields.contains(entry.getKey())) continue;
                setClause.append(", ").append(entry.getKey()).append("=?");
                params.add(entry.getValue());
            }
            if (params.isEmpty()) return ApiResponse.badRequest("no allowed fields to update");
            params.add(reportId);
            int affected = jdbcTemplate.update("update biz_operation_report " + setClause + " where id=? and deleted=0", params.toArray());
            if (affected > 0) updated++;
        }
        auditLog(null, "BATCH_UPDATE", "REPORT", toJson(reportIds), backupBatchId, user, admin,
                "batch update reports " + updated, "SUCCESS", null, request);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("updatedCount", updated);
        result.put("backupBatchId", backupBatchId);
        return ApiResponse.ok(result);
    }

    private int softDeleteReport(Long reportId) {
        return jdbcTemplate.update("""
                update biz_operation_report
                set title=concat(left(title, 220), ' [deleted-', id, '-', date_format(now(), '%Y%m%d%H%i%s'), ']'),
                    deleted=1,
                    updated_at=now()
                where id=? and deleted=0
                """, reportId);
    }

    private Map<String, Object> consumeAdminToken(String confirmToken, String operationType, String targetType,
                                                  List<Long> ids, Map<String, Object> user) {
        if (confirmToken == null || confirmToken.isBlank()) throw new IllegalArgumentException("admin verification required");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from admin_verify_tokens where token=? and used=0 and expires_at > now() and operator_id=?",
                confirmToken, user.get("id"));
        if (rows.isEmpty()) throw new IllegalArgumentException("admin verification expired or mismatched");
        Map<String, Object> row = rows.get(0);
        String savedOperation = String.valueOf(row.get("operation_type") == null ? "" : row.get("operation_type"));
        String savedTarget = String.valueOf(row.get("target_type") == null ? "" : row.get("target_type"));
        String savedHash = String.valueOf(row.get("target_ids_hash") == null ? "" : row.get("target_ids_hash"));
        if (!savedOperation.isBlank() && !savedOperation.equals(operationType)) throw new IllegalArgumentException("admin verification operation mismatched");
        if (!savedTarget.isBlank() && !savedTarget.equals(targetType)) throw new IllegalArgumentException("admin verification target mismatched");
        if (!savedHash.isBlank() && !savedHash.equals(idsHash(ids))) throw new IllegalArgumentException("admin verification records mismatched");
        jdbcTemplate.update("update admin_verify_tokens set used=1 where token=?", confirmToken);
        return Map.of("id", row.get("admin_id"), "real_name", row.get("admin_name"));
    }

    private String backupReports(List<Long> reportIds, String reason, Map<String, Object> user, Map<String, Object> admin) {
        String backupBatchId = "BAK-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 4).toUpperCase();
        for (Long reportId : reportIds) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from biz_operation_report where id=? and deleted=0", reportId);
            if (rows.isEmpty()) continue;
            Map<String, Object> row = rows.get(0);
            String reportJson = toJson(row);
            jdbcTemplate.update(
                    "insert into report_backups(backup_batch_id, report_id, report_data, report_name, backup_reason, operator_id, operator_name, admin_id, admin_name, data_size, target_type) values(?,?,?,?,?,?,?,?,?,?,?)",
                    backupBatchId, reportId, reportJson, String.valueOf(row.get("title")), reason,
                    user.get("id"), user.get("real_name"), admin.get("id"), admin.get("real_name"),
                    reportJson.getBytes(StandardCharsets.UTF_8).length, "REPORT");
        }
        return backupBatchId;
    }

    private void auditLog(Long reportId, String action, String targetType, String targetIds,
                          String backupBatchId, Map<String, Object> user, Map<String, Object> adminUser,
                          String summary, String result, String errorMessage, HttpServletRequest request) {
        try {
            jdbcTemplate.update(
                    "insert into sys_audit_log(action, target_type, target_ids, backup_batch_id, operator_id, operator_name, admin_id, admin_name, summary, result, error_message, ip_address, user_agent) values(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    action, targetType, targetIds, backupBatchId,
                    user.get("id"), user.get("real_name"),
                    adminUser != null ? adminUser.get("id") : null,
                    adminUser != null ? adminUser.get("real_name") : null,
                    summary, result, errorMessage,
                    clientIp(request), request.getHeader("User-Agent"));
        } catch (Exception ignored) {}
    }

    @PostMapping("/ai-analysis")
    public ApiResponse<Map<String, Object>> aiAnalysis(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        Map<String, Object> snapshot = map(body.get("sourceSnapshot"));
        String type = val(body, "type", "鍛ㄦ姤");
        String title = val(body, "title", "杩愯惀鎶ュ憡");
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
                       source_label, source_snapshot_json, generated_by_name, generated_at, updated_at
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
            String reportType = String.valueOf(row.get("report_type"));
            Map<String, Object> snapshot = parseJsonMap(String.valueOf(row.get("source_snapshot_json") == null ? "" : row.get("source_snapshot_json")));

            // ── Title ──
            addParagraph(document, title, true, 22, ParagraphAlignment.CENTER);
            addParagraph(document, "", false, 6, ParagraphAlignment.LEFT);

            // ── Metadata table ──
            String[][] metaData = {
                {"报告类型", reportType},
                {"统计周期", String.valueOf(row.get("period_label"))},
                {"生成用户", String.valueOf(row.get("generated_by_name") == null ? row.get("owner_name") : row.get("generated_by_name"))},
                {"导出时间", LocalDateTime.now().format(EXPORT_TIME)}
            };
            XWPFTable metaTable = document.createTable(metaData.length, 2);
            styleTable(metaTable, "F5F7FA", "1F2937", 10);
            for (int i = 0; i < metaData.length; i++) {
                setCell(metaTable.getRow(i).getCell(0), metaData[i][0], true, "6B7280", "F5F7FA", 10);
                setCell(metaTable.getRow(i).getCell(1), metaData[i][1], false, "1F2937", "FFFFFF", 10);
            }
            addParagraph(document, "", false, 10, ParagraphAlignment.LEFT);

            // ── Build KPI data from snapshot or content ──
            KpiData kpi = extractKpiData(snapshot, row);

            if (kpi != null && kpi.hasData()) {
                // ── Section 1: KPI Dashboard ──
                addStyledHeading(document, "一、本周数据概览", 16);

                XWPFTable kpiTable = document.createTable(5, 4);
                styleTable(kpiTable, "F5F7FA", "1F2937", 11);
                // Header row
                setCell(kpiTable.getRow(0).getCell(0), "指标", true, "FFFFFF", "2B579A", 11);
                setCell(kpiTable.getRow(0).getCell(1), "目标", true, "FFFFFF", "2B579A", 11);
                setCell(kpiTable.getRow(0).getCell(2), "实际完成", true, "FFFFFF", "2B579A", 11);
                setCell(kpiTable.getRow(0).getCell(3), "达成率", true, "FFFFFF", "2B579A", 11);
                // Data rows
                String[] kpiBg = {"FFFFFF", "F8FAFC"};
                addKpiRow(kpiTable.getRow(1), 0, "电话数量", kpi.callTarget, kpi.callActual, kpi.callActual, kpiBg[0]);
                addKpiRow(kpiTable.getRow(2), 1, "微信数量", kpi.wechatTarget, kpi.wechatActual, kpi.wechatActual, kpiBg[1]);
                addKpiRow(kpiTable.getRow(3), 2, "意向客户", kpi.intentTarget, kpi.intentActual, kpi.intentActual, kpiBg[0]);
                addKpiRow(kpiTable.getRow(4), 3, "电话接通", kpi.callActual, kpi.callConnected, kpi.callActual, kpiBg[1]);

                addParagraph(document, "", false, 10, ParagraphAlignment.LEFT);
                addStyledHeading(document, "二、绩效结果图表", 16);
                addKpiChart(document, kpi);
                addParagraph(document, "", false, 10, ParagraphAlignment.LEFT);

                // ── Section 2: Daily Breakdown Table ──
                addStyledHeading(document, "三、每日工作明细", 16);

                if (kpi.dailyRows != null && !kpi.dailyRows.isEmpty()) {
                    int colCount = 5;
                    int rowCount = kpi.dailyRows.size() + 1;
                    XWPFTable dailyTable = document.createTable(rowCount, colCount);
                    styleTable(dailyTable, "E5E7EB", "374151", 10);
                    // Header
                    String[] headers = {"日期", "电话(目标/实际/接通)", "微信(目标/实际)", "意向(目标/实际)", "其他工作事项"};
                    for (int c = 0; c < headers.length; c++) {
                        setCell(dailyTable.getRow(0).getCell(c), headers[c], true, "FFFFFF", "374151", 10);
                    }
                    // Data
                    for (int r = 0; r < kpi.dailyRows.size(); r++) {
                        DailyRow dr = kpi.dailyRows.get(r);
                        String rowBg = r % 2 == 0 ? "FFFFFF" : "F9FAFB";
                        XWPFTableRow dRow = dailyTable.getRow(r + 1);
                        setCell(dRow.getCell(0), dr.dayLabel, true, "374151", rowBg, 10);
                        String phoneStr = dr.callTarget + " / " + dr.callActual + " / " + dr.callConnected;
                        setCell(dRow.getCell(1), phoneStr, false, "1F2937", rowBg, 10);
                        String wechatStr = dr.wechatTarget + " / " + dr.wechatActual;
                        setCell(dRow.getCell(2), wechatStr, false, "1F2937", rowBg, 10);
                        String intentStr = dr.intentTarget + " / " + dr.intentActual;
                        setCell(dRow.getCell(3), intentStr, false, "1F2937", rowBg, 10);
                        setCell(dRow.getCell(4), dr.otherContent != null ? dr.otherContent : "无", false, "6B7280", rowBg, 9);
                    }
                    addParagraph(document, "", false, 10, ParagraphAlignment.LEFT);
                }
            }

            if (!"工作周报".equals(reportType) && !"公司工作周报".equals(reportType)) {
                addStyledHeading(document, "四、详细报告", 16);
                String content = String.valueOf(row.get("content") == null ? "" : row.get("content"));
                for (String block : content.split("\\R\\R+")) {
                    if (!block.isBlank()) addParagraph(document, block, false, 10, ParagraphAlignment.LEFT);
                }
            }

            // ── Footer ──
            addParagraph(document, "", false, 8, ParagraphAlignment.LEFT);
            XWPFParagraph footer = document.createParagraph();
            footer.setAlignment(ParagraphAlignment.CENTER);
            XWPFRun footerRun = footer.createRun();
            footerRun.setFontFamily("Microsoft YaHei");
            footerRun.setFontSize(8);
            footerRun.setColor("9CA3AF");
            footerRun.setText("— 本报告由亿动优创运营管理平台自动生成 —");

            document.write(response.getOutputStream());
        }
    }

    // ======================== export helper classes & methods ========================

    private static class DailyRow {
        String dayLabel;
        int callTarget, callActual, callConnected;
        int wechatTarget, wechatActual;
        int intentTarget, intentActual;
        String otherContent;
    }

    private static class KpiData {
        int callTarget, callActual, callConnected;
        int wechatTarget, wechatActual;
        int intentTarget, intentActual;
        List<DailyRow> dailyRows;
        boolean hasData() { return callTarget > 0 || callActual > 0 || wechatActual > 0 || intentActual > 0; }
    }

    @SuppressWarnings("unchecked")
    private KpiData extractKpiData(Map<String, Object> snapshot, Map<String, Object> row) {
        KpiData kpi = new KpiData();
        // Try snapshot first
        Map<String, Object> workDailyRows = null;
        Map<String, Object> workDayMetas = null;
        if (!snapshot.isEmpty()) {
            workDailyRows = map(snapshot.get("workDailyRows"));
            workDayMetas = map(snapshot.get("workDayMetas"));
        }
        if (workDailyRows != null && !workDailyRows.isEmpty()) {
            kpi.dailyRows = new ArrayList<>();
            String[] dayOrder = {"周一","周二","周三","周四","周五","周六","周日"};
            for (String day : dayOrder) {
                DailyRow dr = new DailyRow();
                dr.dayLabel = day;
                if (workDayMetas != null) {
                    Map<String, Object> meta = map(workDayMetas.get(day));
                    if (!meta.isEmpty()) dr.dayLabel = String.valueOf(meta.getOrDefault("title", day));
                }
                List<Map<String, Object>> rows = (List<Map<String, Object>>) workDailyRows.get(day);
                if (rows == null) rows = List.of();
                for (Map<String, Object> r : rows) {
                    String project = String.valueOf(r.getOrDefault("project", ""));
                    int target = (int) number(r.get("target"));
                    int actual = (int) number(r.get("actual"));
                    int connected = (int) number(r.get("connected"));
                    if (project.contains("电话")) {
                        dr.callTarget = target;
                        dr.callActual = actual;
                        dr.callConnected = connected;
                    } else if (project.contains("微信")) {
                        dr.wechatTarget = target;
                        dr.wechatActual = actual;
                    } else if (project.contains("意向")) {
                        dr.intentTarget = target;
                        dr.intentActual = actual;
                    } else if (project.contains("其他")) {
                        dr.otherContent = String.valueOf(r.getOrDefault("content", r.getOrDefault("remark", "")));
                    }
                }
                kpi.callTarget += dr.callTarget;
                kpi.callActual += dr.callActual;
                kpi.callConnected += dr.callConnected;
                kpi.wechatTarget += dr.wechatTarget;
                kpi.wechatActual += dr.wechatActual;
                kpi.intentTarget += dr.intentTarget;
                kpi.intentActual += dr.intentActual;
                kpi.dailyRows.add(dr);
            }
            return kpi;
        }
        // Fallback: parse text content
        String content = String.valueOf(row.get("content") == null ? "" : row.get("content"));
        if (content.isBlank()) return null;
        kpi.dailyRows = new ArrayList<>();
        return kpi;
    }

    private void addKpiRow(XWPFTableRow row, int idx, String label, int target, int actual, int divisor, String bg) {
        String rateColor = "059669";
        String rateText = "—";
        if (divisor > 0) {
            double rate = actual * 100.0 / divisor;
            rateText = String.format("%.1f%%", rate);
            if (rate < 60) rateColor = "DC2626";
            else if (rate < 90) rateColor = "D97706";
        } else if (actual > 0 && divisor == 0) {
            rateText = "—";
        } else if (target > 0 && actual == 0) {
            rateText = "0%";
            rateColor = "DC2626";
        }
        setCell(row.getCell(0), label, true, "374151", bg, 11);
        setCell(row.getCell(1), String.valueOf(target), false, "6B7280", bg, 11);
        setCell(row.getCell(2), String.valueOf(actual), false, "1F2937", bg, 11);
        setCell(row.getCell(3), rateText, true, rateColor, bg, 11);
    }

    private void addStyledHeading(XWPFDocument document, String text, int fontSize) {
        XWPFParagraph p = document.createParagraph();
        p.setAlignment(ParagraphAlignment.LEFT);
        p.setSpacingBefore(240);
        p.setSpacingAfter(120);
        XWPFRun run = p.createRun();
        run.setFontFamily("Microsoft YaHei");
        run.setFontSize(fontSize);
        run.setBold(true);
        run.setColor("1F2937");
        run.setText(text);
    }

    private void addKpiChart(XWPFDocument document, KpiData kpi) throws Exception {
        int width = 1200;
        int height = 520;
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, width, height);
        g.setFont(new Font("Microsoft YaHei", Font.PLAIN, 24));
        String[] labels = {"电话数量", "微信数量", "意向客户"};
        int[] targets = {kpi.callTarget, kpi.wechatTarget, kpi.intentTarget};
        int[] actuals = {kpi.callActual, kpi.wechatActual, kpi.intentActual};
        int max = 1;
        for (int value : targets) max = Math.max(max, value);
        for (int value : actuals) max = Math.max(max, value);
        int left = 120;
        int bottom = 410;
        int chartHeight = 320;
        int groupWidth = 300;
        g.setColor(new Color(0xD1D5DB));
        g.setStroke(new BasicStroke(2));
        g.drawLine(left, bottom, 1080, bottom);
        for (int i = 0; i < labels.length; i++) {
            int x = left + 90 + i * groupWidth;
            int targetHeight = (int) Math.round(targets[i] * chartHeight / (double) max);
            int actualHeight = (int) Math.round(actuals[i] * chartHeight / (double) max);
            g.setColor(new Color(0x93C5FD));
            g.fillRoundRect(x, bottom - targetHeight, 72, targetHeight, 12, 12);
            g.setColor(new Color(0x2563EB));
            g.fillRoundRect(x + 88, bottom - actualHeight, 72, actualHeight, 12, 12);
            g.setColor(new Color(0x1F2937));
            g.drawString(String.valueOf(targets[i]), x + 18, bottom - targetHeight - 10);
            g.drawString(String.valueOf(actuals[i]), x + 106, bottom - actualHeight - 10);
            g.drawString(labels[i], x + 22, bottom + 42);
        }
        g.setColor(new Color(0x93C5FD));
        g.fillRect(830, 28, 32, 20);
        g.setColor(new Color(0x374151));
        g.drawString("目标", 875, 48);
        g.setColor(new Color(0x2563EB));
        g.fillRect(970, 28, 32, 20);
        g.setColor(new Color(0x374151));
        g.drawString("实际", 1015, 48);
        g.dispose();
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        XWPFParagraph paragraph = document.createParagraph();
        paragraph.setAlignment(ParagraphAlignment.CENTER);
        XWPFRun run = paragraph.createRun();
        run.addPicture(new ByteArrayInputStream(output.toByteArray()), XWPFDocument.PICTURE_TYPE_PNG,
                "work-report-kpi.png", 600 * 9525, 260 * 9525);
    }

    private void styleTable(XWPFTable table, String borderColor, String textColor, int fontSize) {
        table.setWidth("100%");
        table.setTableAlignment(org.apache.poi.xwpf.usermodel.TableRowAlign.CENTER);
    }

    private void setCell(XWPFTableCell cell, String text, boolean bold, String textColor, String bgColor, int fontSize) {
        cell.removeParagraph(0);
        XWPFParagraph p = cell.addParagraph();
        p.setAlignment(ParagraphAlignment.LEFT);
        XWPFRun run = p.createRun();
        run.setFontFamily("Microsoft YaHei");
        run.setFontSize(fontSize);
        run.setBold(bold);
        run.setColor(textColor);
        run.setText(text == null ? "" : text);
        // Background color
        CTTcPr tcPr = cell.getCTTc().getTcPr();
        if (tcPr == null) tcPr = cell.getCTTc().addNewTcPr();
        CTShd shd = tcPr.isSetShd() ? tcPr.getShd() : tcPr.addNewShd();
        shd.setVal(org.openxmlformats.schemas.wordprocessingml.x2006.main.STShd.CLEAR);
        shd.setFill(bgColor);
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
        text.append("Report type: ").append(row.get("report_type")).append("\n");
        text.append("Period: ").append(row.get("period_label")).append("\n");
        text.append("Report type: ").append(row.get("report_type")).append("\n");
        text.append("Exported at: ").append(LocalDateTime.now().format(EXPORT_TIME)).append("\n\n");
        if (row.get("ai_analysis") != null) {
            text.append("AI鍒嗘瀽\n").append(row.get("ai_analysis")).append("\n\n");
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
        if (!SUPPORTED_REPORT_TYPES.contains(type)) return ApiResponse.badRequest("unsupported report type");
        if (isSalesDailySavedReportType(type)) {
            return isOperator(user) ? null : ApiResponse.forbidden("only operation managers can maintain sales daily summary reports");
        }
        if (isSystemAdmin(user)) return null;
        if ("运营周报".equals(type) || "运营月报".equals(type) || "周报".equals(type) || "月报".equals(type) || "公司运营周报".equals(type) || "公司运营月报".equals(type) || "周计划".equals(type) || "月计划".equals(type)) {
            return isOperator(user) ? null : ApiResponse.forbidden("only operation managers or system admins can maintain operation reports");
        }
        if ("公司规划".equals(type) || "公司运营规划".equals(type)) {
            return isOperator(user) ? null : ApiResponse.forbidden("only operation managers or system admins can maintain company plans");
        }
        if ("工作周报".equals(type) || "公司工作周报".equals(type)) {
            if (!editing) return null;
            return String.valueOf(user.get("id")).equals(String.valueOf(row.get("owner_id")))
                    ? null : ApiResponse.forbidden("normal users can only maintain their own work reports");
        }
        return ApiResponse.forbidden("no permission to maintain this report");
    }
    private boolean canExport(Map<String, Object> user, Map<String, Object> row) {
        String type = String.valueOf(row.get("report_type"));
        if (isSalesDailySavedReportType(type)) return isOperator(user);
        if (canManageAllWorkReports(user)) return true;
        return "工作周报".equals(type) && String.valueOf(user.get("id")).equals(String.valueOf(row.get("owner_id")));
    }

    private boolean canViewSalesDaily(Map<String, Object> user) {
        return isSystemAdmin(user) || isOperator(user);
    }

    private boolean isSalesDailySavedReportType(String type) {
        return SALES_DAILY_SUMMARY_REPORT_TYPE.equals(type) || SALES_DAILY_AI_REPORT_TYPE.equals(type);
    }

    private Map<String, Object> buildSalesDailyData(String period, String day, String date) {
        List<Map<String, Object>> owners = jdbcTemplate.queryForList("""
                select distinct u.id, u.real_name, u.username
                from sys_user u
                left join sys_user_role ur on ur.user_id=u.id
                where ifnull(u.status,'enabled')='enabled'
                  and (u.role_code='sales_consultant' or ur.role_code='sales_consultant')
                order by u.real_name, u.id
                """);
        List<Map<String, Object>> dailyRows = jdbcTemplate.queryForList("""
                select id, work_day as day, row_no as no, project,
                       target_count as target, actual_count as actual, connected_count as connected,
                       completed_content as content, remark, owner_id, owner_name,
                       finalized_at is not null as saved,
                       date_format(finalized_at, '%Y-%m-%d %H:%i') as saved_at,
                       date_format(updated_at, '%Y-%m-%d %H:%i') as updated
                from biz_work_daily
                where deleted=0 and period_label=? and work_day=?
                order by owner_name, row_no, id
                """, period, day);
        Map<Long, Map<String, Map<String, Object>>> latestRowsByOwner = new LinkedHashMap<>();
        for (Map<String, Object> row : dailyRows) {
            Long ownerId = nullableLong(row.get("owner_id"));
            String project = String.valueOf(row.getOrDefault("project", "")).trim();
            if (ownerId != null && !project.isBlank()) {
                // Rows are ordered by id ascending, so replacement keeps the newest active row.
                latestRowsByOwner.computeIfAbsent(ownerId, ignored -> new LinkedHashMap<>()).put(project, row);
            }
        }
        Map<Long, List<Map<String, Object>>> rowsByOwner = new LinkedHashMap<>();
        latestRowsByOwner.forEach((ownerId, projectRows) -> rowsByOwner.put(ownerId, new ArrayList<>(projectRows.values())));

        List<Map<String, Object>> rows = new ArrayList<>();
        long callTarget = 0, callActual = 0, callConnected = 0;
        long intentTarget = 0, intentActual = 0, wechatTarget = 0, wechatActual = 0;
        int submitted = 0;
        for (Map<String, Object> owner : owners) {
            Long ownerId = nullableLong(owner.get("id"));
            Map<String, Object> item = summarizeSalesDailyOwner(owner, ownerId == null ? List.of() : rowsByOwner.getOrDefault(ownerId, List.of()));
            rows.add(item);
            if (Boolean.TRUE.equals(item.get("submitted"))) submitted++;
            callTarget += number(item.get("callTarget"));
            callActual += number(item.get("callActual"));
            callConnected += number(item.get("callConnected"));
            intentTarget += number(item.get("intentTarget"));
            intentActual += number(item.get("intentActual"));
            wechatTarget += number(item.get("wechatTarget"));
            wechatActual += number(item.get("wechatActual"));
        }
        Map<Long, Map<String, Object>> reminderStats = notificationService.salesDailyReminderStats(
                date == null || date.isBlank() ? LocalDate.now() : LocalDate.parse(date));
        for (Map<String, Object> row : rows) {
            Long ownerId = nullableLong(row.get("ownerId"));
            Map<String, Object> reminder = ownerId == null ? null : reminderStats.get(ownerId);
            long reminderCount = reminder == null ? 0 : number(reminder.get("reminderCount"));
            long readCount = reminder == null ? 0 : number(reminder.get("readCount"));
            row.put("reminderCount", reminderCount);
            row.put("lastRemindedAt", reminder == null ? "" : String.valueOf(reminder.getOrDefault("lastRemindedAt", "")));
            row.put("reminderStatus", reminderCount == 0 ? "未提醒" : readCount > 0 ? "已读" : "未读");
        }
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", owners.size());
        summary.put("submitted", submitted);
        summary.put("missing", Math.max(owners.size() - submitted, 0));
        summary.put("reminded", rows.stream().filter(row -> number(row.get("reminderCount")) > 0).count());
        summary.put("submitRate", owners.isEmpty() ? "0%" : String.format("%.1f%%", submitted * 100.0 / owners.size()));
        summary.put("callTarget", callTarget);
        summary.put("callActual", callActual);
        summary.put("callConnected", callConnected);
        summary.put("callRate", callActual == 0 ? "0%" : String.format("%.1f%%", callConnected * 100.0 / callActual));
        summary.put("intentTarget", intentTarget);
        summary.put("intentActual", intentActual);
        summary.put("wechatTarget", wechatTarget);
        summary.put("wechatActual", wechatActual);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", period);
        data.put("day", day);
        data.put("date", date == null || date.isBlank() ? day : date);
        data.put("summary", summary);
        data.put("rows", rows);
        data.put("analysis", salesDailyAnalysis(Map.of("summary", summary, "rows", rows)));
        return data;
    }

    private Map<String, Object> summarizeSalesDailyOwner(Map<String, Object> owner, List<Map<String, Object>> items) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("ownerId", nullableLong(owner.get("id")));
        row.put("ownerName", String.valueOf(owner.get("real_name") == null ? owner.get("username") : owner.get("real_name")));
        row.put("username", String.valueOf(owner.get("username") == null ? "" : owner.get("username")));
        row.put("submitted", !items.isEmpty());
        row.put("status", items.isEmpty() ? "未提交" : "已提交");
        row.put("rows", items);
        long callTarget = 0, callActual = 0, callConnected = 0;
        long intentTarget = 0, intentActual = 0, wechatTarget = 0, wechatActual = 0;
        StringBuilder other = new StringBuilder();
        String updated = "";
        String savedAt = "";
        for (Map<String, Object> item : items) {
            String project = String.valueOf(item.getOrDefault("project", ""));
            long target = number(item.get("target"));
            long actual = number(item.get("actual"));
            long connected = number(item.get("connected"));
            if (project.contains("电话")) {
                callTarget += target;
                callActual += actual;
                callConnected += connected;
            } else if (project.contains("意向")) {
                intentTarget += target;
                intentActual += actual;
            } else if (project.contains("微信")) {
                wechatTarget += target;
                wechatActual += actual;
            } else {
                String text = String.valueOf(item.get("content") == null ? item.getOrDefault("remark", "") : item.get("content")).trim();
                if (!text.isBlank()) {
                    if (other.length() > 0) other.append("；");
                    other.append(text);
                }
            }
            if (item.get("updated") != null) updated = String.valueOf(item.get("updated"));
            if (item.get("saved_at") != null) savedAt = String.valueOf(item.get("saved_at"));
        }
        row.put("callTarget", callTarget);
        row.put("callActual", callActual);
        row.put("callConnected", callConnected);
        row.put("callRate", callActual == 0 ? "0%" : String.format("%.1f%%", callConnected * 100.0 / callActual));
        row.put("intentTarget", intentTarget);
        row.put("intentActual", intentActual);
        row.put("wechatTarget", wechatTarget);
        row.put("wechatActual", wechatActual);
        row.put("otherText", other.toString());
        row.put("updated", updated);
        row.put("savedAt", savedAt);
        if (!items.isEmpty() && (callTarget > 0 && callActual < callTarget || intentTarget > 0 && intentActual < intentTarget || wechatTarget > 0 && wechatActual < wechatTarget)) {
            row.put("status", "待关注");
        }
        return row;
    }

    @SuppressWarnings("unchecked")
    private String salesDailyAnalysis(Map<String, Object> data) {
        Map<String, Object> summary = map(data.get("summary"));
        List<Map<String, Object>> rows = data.get("rows") instanceof List<?> values ? (List<Map<String, Object>>) values : List.of();
        List<String> missing = rows.stream().filter(row -> !Boolean.TRUE.equals(row.get("submitted"))).map(row -> String.valueOf(row.get("ownerName"))).toList();
        List<String> watch = rows.stream().filter(row -> "待关注".equals(String.valueOf(row.get("status")))).map(row -> String.valueOf(row.get("ownerName"))).toList();
        List<String> good = rows.stream()
                .filter(row -> Boolean.TRUE.equals(row.get("submitted"))
                        && number(row.get("callTarget")) > 0
                        && number(row.get("callActual")) >= number(row.get("callTarget"))
                        && number(row.get("intentActual")) >= number(row.get("intentTarget"))
                        && number(row.get("wechatActual")) >= number(row.get("wechatTarget")))
                .map(row -> String.valueOf(row.get("ownerName")))
                .toList();
        StringBuilder text = new StringBuilder();
        text.append("今日销售顾问日报应提交 ").append(summary.getOrDefault("total", 0))
                .append(" 人，已提交 ").append(summary.getOrDefault("submitted", 0))
                .append(" 人，提交率 ").append(summary.getOrDefault("submitRate", "0%"))
                .append("。电话实际完成 ").append(summary.getOrDefault("callActual", 0))
                .append(" 次，整体接通率 ").append(summary.getOrDefault("callRate", "0%"))
                .append("；意向客户 ").append(summary.getOrDefault("intentActual", 0))
                .append(" 个，微信新增 ").append(summary.getOrDefault("wechatActual", 0)).append(" 个。\n");
        text.append(good.isEmpty() ? "暂无全部核心指标均达标的销售顾问。" : "完成情况较好的销售顾问：" + String.join("、", good) + "。");
        if (!watch.isEmpty()) text.append(" 需关注完成率偏低人员：").append(String.join("、", watch)).append("。");
        if (!missing.isEmpty()) text.append(" 未提交日报人员：").append(String.join("、", missing)).append("，建议运营主管及时提醒补录。");
        text.append("\n建议明日重点跟进未提交日报、电话完成不足和意向客户转化不足的人员，并将优秀沟通话术沉淀到销售知识库。");
        return text.toString();
    }

    private boolean isSystemAdmin(Map<String, Object> user) {
        return hasAnyRole(user, "system_admin", "super_admin")
                || "admin".equals(String.valueOf(user.get("username")));
    }

    private boolean isOperator(Map<String, Object> user) {
        return hasAnyRole(user, "operation_manager");
    }

    private boolean isSalesConsultant(Map<String, Object> user) {
        if ("sales_consultant".equals(String.valueOf(user.get("role_code")))) return true;
        Object roleCodes = user.get("role_codes");
        return roleCodes instanceof List<?> roles && roles.stream().anyMatch(role -> "sales_consultant".equals(String.valueOf(role)));
    }

    private Object reportOwnerId(String type, Map<String, Object> user) {
        return ("工作周报".equals(type) || "公司工作周报".equals(type)) ? user.get("id") : 0;
    }

    private boolean canManageAllWorkReports(Map<String, Object> user) {
        return isSystemAdmin(user) || isOperator(user);
    }

    private boolean hasAnyRole(Map<String, Object> user, String... expected) {
        Set<String> roles = new java.util.HashSet<>();
        roles.add(String.valueOf(user.get("role_code")));
        Object roleCodes = user.get("role_codes");
        if (roleCodes instanceof List<?> values) {
            for (Object value : values) roles.add(String.valueOf(value));
        }
        for (String role : expected) {
            if (roles.contains(role)) return true;
        }
        return false;
    }

    private Long nullableLong(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private String reportOwnerName(String type, Map<String, Object> user) {
        return ("工作周报".equals(type) || "公司工作周报".equals(type)) ? String.valueOf(user.get("real_name")) : "运营";
    }

    private String sourceLabel(String type) {
        if ("运营周报".equals(type) || "运营月报".equals(type) || "周报".equals(type) || "月报".equals(type) || "公司运营周报".equals(type) || "公司运营月报".equals(type) || "周计划".equals(type) || "月计划".equals(type)) return "operation data, project progress, CRM follow-up, contracts and payments";
        if ("工作周报".equals(type) || "公司工作周报".equals(type)) return "personal daily work and task completion";
        if (SALES_DAILY_SUMMARY_REPORT_TYPE.equals(type)) return "sales daily reports, reminder status and operation summary";
        if (SALES_DAILY_AI_REPORT_TYPE.equals(type)) return "sales daily reports and AI summary";
        if ("公司规划".equals(type) || "公司运营规划".equals(type)) return "company next week plan and key goals";
        return "system report data";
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
        String local = "Report " + title + " includes " + number(summary.get("contractCount"))
                + " contracts, " + number(summary.get("projectCount"))
                + " projects, " + number(summary.get("operatorPatentCount"))
                + " operation patents. " + (warnings.isEmpty() ? "Data snapshot looks complete." : "Some source data is missing; please verify the source tables.");
        String analysis = local;
        try {
            Map<String, Object> aiPayload = new LinkedHashMap<>();
            aiPayload.put("message", "Analyze this operation report. Type: " + type + ". Title: " + title + ". Content: " + content);
            aiPayload.put("period", "year");
            Map<String, Object> ai = aiChatService.chat(aiPayload);
            String reply = String.valueOf(ai.get("reply") == null ? "" : ai.get("reply"));
            if (!reply.isBlank()) analysis = reply;
        } catch (Exception ignored) {}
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
            return ApiResponse.badRequest("operation report snapshot is invalid");
        }
        Map<String, Object> snapshot = parseJsonMap(sourceSnapshot);
        if (snapshot.isEmpty()) return ApiResponse.badRequest("杩愯惀鎶ュ憡鏁版嵁蹇収鏍煎紡寮傚父锛岃閲嶆柊鐢熸垚");
        if (totalBusinessCount(map(snapshot.get("summary"))) <= 0) {
            return ApiResponse.badRequest("operation report snapshot is invalid");
        }
        return null;
    }

    private boolean isOperationReportType(String type) {
        return "鍛ㄦ姤".equals(type) || "鏈堟姤".equals(type) || "杩愯惀鍛ㄦ姤".equals(type) || "杩愯惀鏈堟姤".equals(type);
    }

    private long totalBusinessCount(Map<String, Object> summary) {
        return number(summary.get("contractCount")) + number(summary.get("projectCount")) + number(summary.get("operatorPatentCount"));
    }

    private List<String> emptyDataWarnings(Map<String, Object> snapshot) {
        List<String> warnings = new ArrayList<>();
        for (Map<String, Object> row : list(snapshot.get("sources"))) {
            if (number(row.get("count")) <= 0) {
                warnings.add(String.valueOf(row.get("module")) + "鏈懆鏈熸棤鏁版嵁锛岃纭鏄惁绗﹀悎鐪熷疄缁忚惀鎯呭喌");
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
                    ? "宸插舰鎴愯瘉鎹摼锛屽彲鎶芥煡鏉ユ簮琛ㄥ拰鏇存柊鏃堕棿"
                    : "缂哄皯鏈懆鏈熻褰曪紝闇€琛ュ厖鏃犳暟鎹鏄庢垨璋冩暣缁熻鍛ㄦ湡");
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
        fallback.put("city", DEFAULT_WEATHER_CITY);
        fallback.put("lat", DEFAULT_WEATHER_LAT);
        fallback.put("lon", DEFAULT_WEATHER_LON);
        if (ip == null || ip.isBlank() || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.") || "0:0:0:0:0:0:0:1".equals(ip)) {
            return fallback;
        }
        try {
            String url = "http://ip-api.com/json/" + URLEncoder.encode(ip, StandardCharsets.UTF_8) + "?fields=status,city,lat,lon&lang=zh-CN";
            Map<String, Object> data = parseRemoteJson(url);
            if (!"success".equals(String.valueOf(data.get("status")))) return fallback;
            fallback.put("city", String.valueOf(data.getOrDefault("city", DEFAULT_WEATHER_CITY)));
            fallback.put("lat", data.get("lat"));
            fallback.put("lon", data.get("lon"));
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private boolean hasWeatherTemperature(Map<String, Object> days) {
        return days.values().stream()
                .filter(Map.class::isInstance)
                .map(Map.class::cast)
                .map(item -> item.get("temperature"))
                .anyMatch(value -> value != null && !String.valueOf(value).isBlank());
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
        return Math.round(Double.parseDouble(String.valueOf(min))) + "C~" + Math.round(Double.parseDouble(String.valueOf(max))) + "C";
    }

    private String weatherCodeName(Object codeValue) {
        if (codeValue == null) return "暂无天气";
        int code = Integer.parseInt(String.valueOf(codeValue).replace(".0", ""));
        if (code == 0) return "Clear";
        if (code == 1 || code == 2) return "少云";
        if (code == 3) return "多云";
        if (code == 45 || code == 48) return "Fog";
        if (code >= 51 && code <= 57) return "Drizzle";
        if (code >= 61 && code <= 67) return "Rain";
        if (code >= 71 && code <= 77) return "Snow";
        if (code >= 80 && code <= 82) return "阵雨";
        if (code >= 85 && code <= 86) return "阵雪";
        if (code >= 95) return "雷雨";
        return "暂无天气";
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseRemoteJson(String urlValue) throws Exception {
        Exception lastError = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(urlValue).openConnection();
                connection.setConnectTimeout(5000);
                connection.setReadTimeout(5000);
                connection.setRequestProperty("User-Agent", "icoa-operation-report/1.0");
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new IllegalStateException("remote weather service returned HTTP " + status);
                }
                try (var input = connection.getInputStream()) {
                    return objectMapper.readValue(input, Map.class);
                }
            } catch (Exception error) {
                lastError = error;
            } finally {
                if (connection != null) connection.disconnect();
            }
        }
        throw lastError == null ? new IllegalStateException("remote weather service unavailable") : lastError;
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
        LocalDate endDate = range.endExclusive().minusDays(1);
        Object[] periodArgs = new Object[] {range.start(), range.endExclusive()};

        Map<String, Object> workReport = new LinkedHashMap<>();
        workReport.put("employees", rows("""
                select u.id userId, u.real_name employeeName,
                       if(count(w.id)>0,'宸叉彁浜?,'鏈彁浜?) submitStatus,
                       ifnull(sum(case when w.project like '%鐢佃瘽%' then w.actual_count else 0 end),0) callCount,
                       ifnull(sum(case when w.project like '%鐢佃瘽%' then w.connected_count else 0 end),0) connectedCount,
                       ifnull(sum(case when w.project like '%寰俊%' then w.target_count else 0 end),0) targetWechatCount,
                       ifnull(sum(case when w.project like '%寰俊%' then w.actual_count else 0 end),0) actualWechatCount,
                       ifnull(sum(case when w.project like '%鎰忓悜%' then w.target_count else 0 end),0) targetIntentCount,
                       ifnull(sum(case when w.project like '%鎰忓悜%' then w.actual_count else 0 end),0) actualIntentCount
                from sys_user u
                left join biz_work_daily w on w.deleted=0 and w.owner_id=u.id
                  and (w.period_label=? or (date(w.updated_at)>=? and date(w.updated_at)<?))
                where ifnull(u.status,'enabled')='enabled'
                group by u.id,u.real_name
                order by submitStatus desc, actualIntentCount desc, actualWechatCount desc, callCount desc
                """, range.label(), range.start(), range.endExclusive()));

        Map<String, Object> customers = new LinkedHashMap<>();
        customers.put("employees", rows("""
                select case
                         when pool_type='private' then coalesce(nullif(owner_name,''),'鏈垎閰?)
                         else coalesce(nullif(public_source_owner_name,''),'鏈垎閰?)
                       end employeeName,
                       sum(case when pool_type='private' then 1 else 0 end) privateCurrentCount,
                       sum(case when pool_type='private' and created_at>=? and created_at<? then 1 else 0 end) privatePeriodNewCount,
                       sum(case when pool_type='public' then 1 else 0 end) publicCurrentCount,
                       sum(case when pool_type='public' and created_at>=? and created_at<? then 1 else 0 end) publicPeriodNewCount
                from crm_customer
                where deleted=0
                group by case
                           when pool_type='private' then coalesce(nullif(owner_name,''),'鏈垎閰?)
                           else coalesce(nullif(public_source_owner_name,''),'鏈垎閰?)
                         end
                order by privateCurrentCount desc, publicCurrentCount desc
                """, range.start(), range.endExclusive(), range.start(), range.endExclusive()));

        Map<String, Object> opportunities = new LinkedHashMap<>();
        opportunities.put("employees", rows("""
                select coalesce(nullif(owner_name,''),'鏈垎閰?) employeeName,
                       count(*) totalOpportunityCount,
                       sum(case when created_at>=? and created_at<? then 1 else 0 end) periodNewOpportunityCount,
                       sum(case when ifnull(archived,0)=0 then 1 else 0 end) trackingOpportunityCount,
                       sum(case when ifnull(archived,0)=1 and result_status='鎴愪氦' then 1 else 0 end) wonArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='鎴愪氦' and archive_date>=? and archive_date<? then 1 else 0 end) wonArchivePeriod,
                       sum(case when ifnull(archived,0)=1 and result_status='涓㈠崟' then 1 else 0 end) lostArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='涓㈠崟' and archive_date>=? and archive_date<? then 1 else 0 end) lostArchivePeriod
                from biz_opportunity
                where deleted=0
                group by coalesce(nullif(owner_name,''),'鏈垎閰?)
                order by trackingOpportunityCount desc, periodNewOpportunityCount desc
                """, range.start(), range.endExclusive(), range.start(), range.endExclusive(), range.start(), range.endExclusive()));
        opportunities.put("followSummary", rows("""
                select coalesce(nullif(o.owner_name,''),'鏈垎閰?) employeeName,
                       count(distinct r.opportunity_id) periodFollowOpportunityCount,
                       count(r.id) periodFollowRecordCount
                from biz_opportunity_follow_record r
                join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0
                where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?
                group by coalesce(nullif(o.owner_name,''),'鏈垎閰?)
                order by periodFollowRecordCount desc
                """, periodArgs));

        Map<String, Object> certifications = new LinkedHashMap<>();
        certifications.put("summary", rows("""
                select bucket, count(*) count
                from (
                  select case
                           when expiry_date < curdate() then '宸查€炬湡'
                           when expiry_date <= date_add(curdate(), interval 15 day) then '0-15澶?
                           when expiry_date <= date_add(curdate(), interval 30 day) then '16-30澶?
                           when expiry_date <= date_add(curdate(), interval 60 day) then '31-60澶?
                           else '60澶╁'
                         end bucket
                  from biz_certification
                  where deleted=0 and expiry_date is not null and expiry_date <= date_add(curdate(), interval 60 day)
                ) t
                group by bucket
                order by field(bucket,'宸查€炬湡','0-15澶?,'16-30澶?,'31-60澶?,'60澶╁')
                """));
        certifications.put("expiringDetails", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(expiry_date, curdate()) daysLeft,
                       coalesce(nullif(owner_name,''),'鏈垎閰?) ownerName, status,
                       next_review_date nextReviewDate, remark,
                       case
                         when expiry_date < curdate() then '宸查€炬湡'
                         when expiry_date <= date_add(curdate(), interval 15 day) then '15澶╁唴'
                         when expiry_date <= date_add(curdate(), interval 30 day) then '30澶╁唴'
                         when expiry_date <= date_add(curdate(), interval 60 day) then '60澶╁唴'
                         else '60澶╁'
                       end riskLevel
                from biz_certification
                where deleted=0 and expiry_date is not null and expiry_date <= date_add(curdate(), interval 60 day)
                order by expiry_date asc, updated_at desc
                limit 100
                """));

        Map<String, Object> contracts = new LinkedHashMap<>();
        contracts.put("recent", rows("""
                select id, contract_no contractNo, contract_name contractName, customer_name customerName,
                       coalesce(nullif(created_by_name,''),'鏈垎閰?) ownerName, sign_date signDate,
                       contract_amount contractAmount, purchase_amount settlementAmount,
                       ifnull(contract_amount,0)-ifnull(purchase_amount,0) netSalesAmount,
                       payment_amount periodPaymentAmount, payment_amount cumulativePaymentAmount,
                       greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0) unpaidAmount,
                       contract_status contractStatus, payment_status paymentStatus
                from biz_contract
                where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?
                order by sign_date desc, updated_at desc
                limit 100
                """, periodArgs));
        contracts.put("employees", rows("""
                select coalesce(nullif(created_by_name,''),'鏈垎閰?) employeeName,
                       count(*) contractCount,
                       ifnull(sum(contract_amount),0) contractAmount,
                       ifnull(sum(purchase_amount),0) settlementAmount,
                       ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount,
                       ifnull(sum(payment_amount),0) periodPaymentAmount,
                       ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) unpaidAmount
                from biz_contract
                where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?
                group by coalesce(nullif(created_by_name,''),'鏈垎閰?)
                order by contractAmount desc
                """, periodArgs));

        Map<String, Object> projects = new LinkedHashMap<>();
        projects.put("summary", rows("""
                select ifnull(project_type,'鏈爣璁?) projectType, count(*) count,
                       ifnull(sum(project_amount),0) projectAmount,
                       ifnull(sum(purchase_amount),0) purchaseAmount,
                       ifnull(sum(net_sales_amount),0) netSalesAmount
                from biz_project
                where deleted=0
                group by ifnull(project_type,'鏈爣璁?)
                order by count desc
                limit 20
                """));
        projects.put("periodNewCount", count("select count(*) from biz_project where deleted=0 and created_at>=? and created_at<?", periodArgs));
        projects.put("periodCompletedCount", count("select count(*) from biz_project where deleted=0 and actual_finish_date>=? and actual_finish_date<?", periodArgs));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("callCount", sumMetric(workReport, "employees", "callCount"));
        summary.put("connectedCount", sumMetric(workReport, "employees", "connectedCount"));
        summary.put("targetWechatCount", sumMetric(workReport, "employees", "targetWechatCount"));
        summary.put("actualWechatCount", sumMetric(workReport, "employees", "actualWechatCount"));
        summary.put("targetIntentCount", sumMetric(workReport, "employees", "targetIntentCount"));
        summary.put("actualIntentCount", sumMetric(workReport, "employees", "actualIntentCount"));
        summary.put("privateCurrentCount", sumMetric(customers, "employees", "privateCurrentCount"));
        summary.put("privatePeriodNewCount", sumMetric(customers, "employees", "privatePeriodNewCount"));
        summary.put("publicCurrentCount", sumMetric(customers, "employees", "publicCurrentCount"));
        summary.put("publicPeriodNewCount", sumMetric(customers, "employees", "publicPeriodNewCount"));
        summary.put("trackingOpportunityCount", count("select count(*) from biz_opportunity where deleted=0 and ifnull(archived,0)=0"));
        summary.put("periodFollowOpportunityCount", count("""
                select count(distinct r.opportunity_id)
                from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0
                where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?
                """, periodArgs));
        summary.put("periodFollowRecordCount", count("""
                select count(*)
                from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0
                where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?
                """, periodArgs));
        summary.put("wonArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='鎴愪氦'"));
        summary.put("wonArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='鎴愪氦' and archive_date>=? and archive_date<?", periodArgs));
        summary.put("lostArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='涓㈠崟'"));
        summary.put("lostArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='涓㈠崟' and archive_date>=? and archive_date<?", periodArgs));
        summary.put("certExpiring60Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 60 day)"));
        summary.put("certOverdueCount", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date < curdate()"));
        summary.put("contractCount", count("select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractAmount", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractPaymentAmount", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractNetSalesAmount", money("select ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("projectCount", count("select count(*) from biz_project where deleted=0"));
        summary.put("projectPeriodNewCount", projects.get("periodNewCount"));
        summary.put("projectPeriodCompletedCount", projects.get("periodCompletedCount"));

        List<Map<String, Object>> sources = new ArrayList<>();
        sources.add(source("宸ヤ綔鍛ㄦ姤", "鐢佃瘽銆佸井淇°€佹剰鍚戝鎴风洰鏍囦笌瀹為檯", "period_label/updated_at", "biz_work_daily", "period_label=? or (date(updated_at)>=? and date(updated_at)<?)", new Object[] {range.label(), range.start(), range.endExclusive()}));
        sources.add(source("CRM customer pool", "silent customers, stale follow-ups and public pool customers", "created_at/pool_type", "crm_customer", "created_at < ?", new Object[] {range.endExclusive()}));
        sources.add(source("鍟嗘満绠＄悊", "鍟嗘満璺熻釜銆佽窡杩涜褰曘€佹垚鍗?涓㈠崟褰掓。", "created_at/follow_date/archive_date", "biz_opportunity", "created_at < ?", new Object[] {range.endExclusive()}));
        sources.add(source("椤圭洰鍙拌处", "璇佷功鍒版湡銆侀」鐩柊澧炲拰瀹屾垚", "expiry_date/created_at/actual_finish_date", "biz_certification", "expiry_date is not null and expiry_date <= date_add(curdate(), interval 60 day)", new Object[] {}));
        sources.add(source("Contracts", "signed contracts, payments and unpaid amounts", "sign_date", "biz_contract", "ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", Map.of(
                "type", range.type(),
                "mode", range.mode(),
                "label", range.label(),
                "startDate", String.valueOf(range.start()),
                "endDate", String.valueOf(endDate)
        ));
        data.put("summary", summary);
        data.put("workReport", workReport);
        data.put("customers", customers);
        data.put("opportunities", opportunities);
        data.put("certifications", certifications);
        data.put("projects", projects);
        data.put("contracts", contracts);
        data.put("dashboard", Map.of(
                "projectAmount", sumMetric(projects, "summary", "projectAmount"),
                "purchaseAmount", sumMetric(projects, "summary", "purchaseAmount"),
                "netSalesAmount", sumMetric(projects, "summary", "netSalesAmount"),
                "paymentAmount", summary.get("contractPaymentAmount"),
                "unpaidAmount", money("select ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) from biz_contract where deleted=0")
        ));
        data.put("sources", sources);
        data.put("sourceLabel", "business data snapshot");
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return data;
    }

    private Map<String, Object> buildOperationStatsLegacy(PeriodRange range) {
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
                select ifnull(contract_status,'鏈爣璁?) status, count(*) count, ifnull(sum(contract_amount),0) amount
                from biz_contract
                where deleted=0 and """ + contractPeriod + """
                group by ifnull(contract_status,'鏈爣璁?)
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
                select ifnull(project_type,'鏈爣璁?) type, count(*) count, ifnull(sum(project_amount),0) amount,
                       ifnull(sum(purchase_amount),0) purchaseAmount,
                       ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount
                from biz_project
                where deleted=0 and """ + projectPeriod + """
                group by ifnull(project_type,'鏈爣璁?)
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
                select ifnull(operator_customer,'鏈爣璁?) customerName, count(*) count,
                       ifnull(sum(ifnull(order_amount, quote_amount)),0) amount
                from biz_operator_patent
                where deleted=0 and """ + patentPeriod + """
                group by ifnull(operator_customer,'鏈爣璁?)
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
        sources.add(source("鍚堝悓涓績", "biz_contract.sign_date", "sign_date", "biz_contract", contractPeriod, args));
        sources.add(source("椤圭洰鍙拌处", "biz_project.order_time/updated_at", "ifnull(order_time, date(updated_at))", "biz_project", projectPeriod, args));
        sources.add(source("Operator patents", "biz_operator_patent.submit_date", "submit_date", "biz_operator_patent", patentPeriod, args));
        sources.add(source("杩愯惀澶у睆", "biz_project dashboard鍙ｅ緞", "ifnull(order_time, date(updated_at))", "biz_project", projectPeriod, args));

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
        data.put("sourceLabel", "business data snapshot");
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
        item.put("status", total > 0 ? "OK" : "NO_DATA");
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
            return new PeriodRange(normalizedType, "custom", start, end.plusDays(1), start + " 鑷?" + end);
        }
        int y = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        if ("monthly".equals(normalizedType)) {
            int m = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
            LocalDate start = LocalDate.of(y, m, 1);
            return new PeriodRange(normalizedType, "month", start, start.plusMonths(1), y + "-" + String.format("%02d", m));
        }
        LocalDate start = now.with(DayOfWeek.MONDAY);
        return new PeriodRange(normalizedType, "week", start, start.plusDays(7), start + " to " + start.plusDays(6));
    }

    private PeriodRange normalizeRangeLegacy(String type, String period, Integer year, Integer quarter, Integer month,
                                       String startDate, String endDate) {
        LocalDate now = LocalDate.now();
        String normalizedType = "monthly".equalsIgnoreCase(type) ? "monthly" : "weekly";
        if (startDate != null && !startDate.isBlank() && endDate != null && !endDate.isBlank()) {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);
            if (end.isBefore(start)) end = start;
            return new PeriodRange(normalizedType, "custom", start, end.plusDays(1), start + " 鑷?" + end);
        }
        String normalizedPeriod = period == null ? "year" : period;
        int y = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        if ("monthly".equals(normalizedType) && ("month".equals(normalizedPeriod) || month != null)) {
            int m = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
            LocalDate start = LocalDate.of(y, m, 1);
            return new PeriodRange(normalizedType, "month", start, start.plusMonths(1), y + "-" + String.format("%02d", m));
        }
        if ("quarter".equals(normalizedPeriod)) {
            int q = quarter == null ? ((now.getMonthValue() - 1) / 3 + 1) : Math.max(1, Math.min(4, quarter));
            LocalDate start = LocalDate.of(y, (q - 1) * 3 + 1, 1);
            return new PeriodRange(normalizedType, "quarter", start, start.plusMonths(3), y + "骞寸" + q + "瀛ｅ害");
        }
        if ("all".equals(normalizedPeriod)) {
            return new PeriodRange(normalizedType, "all", LocalDate.of(2000, 1, 1), LocalDate.of(2101, 1, 1), "鍏ㄩ儴鏁版嵁");
        }
        if ("weekly".equals(normalizedType)) {
            LocalDate start = now.with(DayOfWeek.MONDAY);
            return new PeriodRange(normalizedType, "week", start, start.plusDays(7), start + " 鑷?" + start.plusDays(6));
        }
        LocalDate start = LocalDate.of(y, 1, 1);
        return new PeriodRange(normalizedType, "year", start, start.plusYears(1), y + " year");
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

    @SuppressWarnings("unchecked")
    private BigDecimal sumMetric(Map<String, Object> parent, String listKey, String metricKey) {
        Object value = parent.get(listKey);
        if (!(value instanceof List<?> items)) return BigDecimal.ZERO;
        BigDecimal total = BigDecimal.ZERO;
        for (Object item : items) {
            if (!(item instanceof Map<?, ?> raw)) continue;
            Object metric = ((Map<String, Object>) raw).get(metricKey);
            if (metric == null || String.valueOf(metric).isBlank()) continue;
            try {
                total = total.add(new BigDecimal(String.valueOf(metric)));
            } catch (Exception ignored) {
                // Ignore non-numeric display values in defensive aggregation.
            }
        }
        return total;
    }

    private void persistOperationStatsSnapshot(PeriodRange range, Map<String, Object> stats, Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_operation_report_stat_snapshot(report_type, period_label, period_start, period_end,
                  generated_by, generated_by_name, snapshot_json)
                values(?,?,?,?,?,?,?)
                """, "monthly".equals(range.type()) ? "杩愯惀鏈堟姤" : "杩愯惀鍛ㄦ姤", range.label(), range.start(),
                range.endExclusive().minusDays(1), user.get("id"), user.get("real_name"), toJson(stats));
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

    private String idsHash(List<Long> ids) {
        try {
            List<Long> sorted = new ArrayList<>(ids);
            sorted.sort(Long::compareTo);
            String raw = sorted.toString();
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    @SuppressWarnings("unchecked")
    private List<Long> extractLongIds(Object value) {
        List<Long> result = new ArrayList<>();
        if (value instanceof List<?> rawList) {
            for (Object item : rawList) {
                if (item instanceof Number) {
                    result.add(((Number) item).longValue());
                } else if (item instanceof Map) {
                    Object idField = ((Map<String, Object>) item).get("id");
                    if (idField != null) {
                        try { result.add(Long.parseLong(String.valueOf(idField))); } catch (Exception ignored) {}
                    }
                } else if (item != null) {
                    try { result.add(Long.parseLong(String.valueOf(item))); } catch (Exception ignored) {}
                }
            }
        }
        return result;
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

    private Object nullableNumber(Object value) {
        if (value == null) return null;
        if (value instanceof String text && text.isBlank()) return null;
        if (value instanceof Number number) return number.longValue();
        try {
            return new BigDecimal(String.valueOf(value)).longValue();
        } catch (Exception ignored) {
            return null;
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

    private LocalDate parseLocalDate(String value) {
        if (value == null || value.isBlank()) return null;
        return LocalDate.parse(value);
    }

    private Map<String, Object> fallbackError(Exception e, String label) {
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("error", e.getMessage());
        fallback.put("summary", Map.of());
        fallback.put("sources", List.of());
        fallback.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        fallback.put("reportType", label);
        return fallback;
    }
}
