package com.yidong.icoa.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import javax.annotation.PostConstruct;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.WeekFields;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class SalesDailyReminderScheduler {
    private static final DateTimeFormatter CN_DATE = DateTimeFormatter.ofPattern("yyyy年MM月dd日");
    private static final DateTimeFormatter EXPORT_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final String[] WORK_DAYS = {"周一", "周二", "周三", "周四", "周五", "周六", "周日"};
    private static final String SALES_DAILY_SUMMARY_REPORT_TYPE = "工作日报汇总";
    private static final String PERSONAL_DAILY_REPORT_TYPE = "工作日报";
    private static final String WEEKLY_REPORT_TYPE = "运营周报";
    private static final String MONTHLY_REPORT_TYPE = "运营月报";

    private final JdbcTemplate jdbcTemplate;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;
    private final boolean enabled;

    public SalesDailyReminderScheduler(JdbcTemplate jdbcTemplate,
                                        NotificationService notificationService,
                                        ObjectMapper objectMapper,
                                        @Value("${icoa.sales-daily-reminder.enabled:true}") boolean enabled) {
        this.jdbcTemplate = jdbcTemplate;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
    }

    @Scheduled(cron = "${icoa.sales-daily-reminder.cron:0 30 17 * * ?}", zone = "Asia/Shanghai")
    public void remindMissingSalesDaily() {
        if (!enabled) return;
        LocalDate date = LocalDate.now();
        remindMissingSalesDaily(date, "auto", "系统自动提醒");
    }

    @PostConstruct
    public void initializeWorkCalendar() {
        jdbcTemplate.execute("""
                create table if not exists sys_work_calendar (
                  work_date date primary key,
                  is_workday tinyint not null,
                  holiday_name varchar(80) default '',
                  source varchar(120) default '国务院年度节假日安排',
                  updated_at datetime not null default current_timestamp on update current_timestamp
                )
                """);
        jdbcTemplate.update("""
                insert into sys_work_calendar(work_date,is_workday,holiday_name) values
                ('2026-01-01',0,'元旦'),('2026-01-02',0,'元旦'),('2026-01-03',0,'元旦'),('2026-01-04',1,'元旦调休补班'),
                ('2026-02-14',1,'春节调休补班'),('2026-02-15',0,'春节'),('2026-02-16',0,'春节'),('2026-02-17',0,'春节'),
                ('2026-02-18',0,'春节'),('2026-02-19',0,'春节'),('2026-02-20',0,'春节'),('2026-02-21',0,'春节'),
                ('2026-02-22',0,'春节'),('2026-02-23',0,'春节'),('2026-02-28',1,'春节调休补班'),
                ('2026-04-04',0,'清明节'),('2026-04-05',0,'清明节'),('2026-04-06',0,'清明节'),
                ('2026-05-01',0,'劳动节'),('2026-05-02',0,'劳动节'),('2026-05-03',0,'劳动节'),('2026-05-04',0,'劳动节'),
                ('2026-05-05',0,'劳动节'),('2026-05-09',1,'劳动节调休补班'),
                ('2026-06-19',0,'端午节'),('2026-06-20',0,'端午节'),('2026-06-21',0,'端午节'),
                ('2026-09-20',1,'中秋节调休补班'),('2026-09-25',0,'中秋节'),('2026-09-26',0,'中秋节'),('2026-09-27',0,'中秋节'),
                ('2026-10-01',0,'国庆节'),('2026-10-02',0,'国庆节'),('2026-10-03',0,'国庆节'),('2026-10-04',0,'国庆节'),
                ('2026-10-05',0,'国庆节'),('2026-10-06',0,'国庆节'),('2026-10-07',0,'国庆节'),('2026-10-10',1,'国庆节调休补班')
                on duplicate key update is_workday=values(is_workday), holiday_name=values(holiday_name), source=values(source)
                """);
    }

    @Scheduled(cron = "${icoa.sales-daily-summary.cron:0 0 18-23 * * ?}", zone = "Asia/Shanghai")
    public void generateSalesDailySummaryReport() {
        if (!enabled) return;
        saveSalesDailySummaryReport(LocalDate.now(), "系统自动生成", 0L);
    }

    @Scheduled(cron = "${icoa.sales-weekly-summary.cron:0 30 18 ? * MON-FRI}", zone = "Asia/Shanghai")
    public void generateWeeklySummaryReport() {
        if (!enabled) return;
        LocalDate today = LocalDate.now();
        if (!shouldGenerateWeekly(today)) return;
        LocalDate start = today.with(DayOfWeek.MONDAY);
        savePeriodReport(WEEKLY_REPORT_TYPE, start, today, null);
    }

    @Scheduled(cron = "${icoa.sales-monthly-summary.cron:0 0 1 1 * ?}", zone = "Asia/Shanghai")
    public void generateMonthlySummaryReport() {
        if (!enabled) return;
        YearMonth target = YearMonth.now().minusMonths(1);
        savePeriodReport(MONTHLY_REPORT_TYPE, target.atDay(1), target.atEndOfMonth(), target.minusMonths(1));
    }

    public int remindMissingSalesDaily(LocalDate date, String sendMode, String senderName) {
        String period = weekLabel(date);
        String day = WORK_DAYS[date.getDayOfWeek().getValue() - 1];
        List<Map<String, Object>> owners = salesConsultants();
        int sent = 0;
        for (Map<String, Object> owner : owners) {
            Long ownerId = Long.valueOf(String.valueOf(owner.get("id")));
            Integer submitted = jdbcTemplate.queryForObject("""
                    select count(*) from biz_work_daily
                    where deleted=0 and period_label=? and work_day=? and owner_id=? and finalized_at is not null
                    """, Integer.class, period, day, ownerId);
            if (submitted != null && submitted > 0) continue;
            sent += notificationService.createSalesDailyReminder(
                    ownerId,
                    String.valueOf(owner.get("real_name") == null ? owner.get("username") : owner.get("real_name")),
                    0L,
                    senderName,
                    date,
                    period,
                    day,
                    "你今天的销售顾问日报尚未提交，请尽快补充并保存。",
                    sendMode
            );
        }
        return sent;
    }

    public void saveSalesDailySummaryReport(LocalDate date, String operatorName, Long operatorId) {
        String period = weekLabel(date);
        String day = WORK_DAYS[date.getDayOfWeek().getValue() - 1];
        Map<String, Object> data = buildSalesDailyData(period, day, date);
        String title = "工作日报汇总 " + date;
        String content = buildReportContent(data);
        String snapshot = toJson(data);
        upsertReport(title, SALES_DAILY_SUMMARY_REPORT_TYPE, period, "销售团队", content, snapshot,
                0L, "运营", operatorId, operatorName);
        savePersonalDailyReports(data, date, period, operatorId, operatorName);
    }

    private List<Map<String, Object>> salesConsultants() {
        return jdbcTemplate.queryForList("""
                select distinct u.id, u.real_name, u.username
                from sys_user u
                left join sys_user_role ur on ur.user_id=u.id
                where ifnull(u.status,'enabled')='enabled'
                  and (u.role_code='sales_consultant' or ur.role_code='sales_consultant')
                order by u.real_name, u.id
                """);
    }

    private Map<String, Object> buildSalesDailyData(String period, String day, LocalDate date) {
        List<Map<String, Object>> owners = salesConsultants();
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
        Map<Long, List<Map<String, Object>>> rowsByOwner = new LinkedHashMap<>();
        for (Map<String, Object> row : dailyRows) {
            Long ownerId = longValue(row.get("owner_id"));
            if (ownerId != null) rowsByOwner.computeIfAbsent(ownerId, ignored -> new ArrayList<>()).add(row);
        }

        List<Map<String, Object>> rows = new ArrayList<>();
        long callTarget = 0, callActual = 0, callConnected = 0;
        long intentTarget = 0, intentActual = 0, wechatTarget = 0, wechatActual = 0;
        int submitted = 0;
        Map<Long, Map<String, Object>> reminders = notificationService.salesDailyReminderStats(date);
        for (Map<String, Object> owner : owners) {
            Long ownerId = longValue(owner.get("id"));
            Map<String, Object> item = summarizeOwner(owner, ownerId == null ? List.of() : rowsByOwner.getOrDefault(ownerId, List.of()));
            Map<String, Object> reminder = ownerId == null ? null : reminders.get(ownerId);
            long reminderCount = reminder == null ? 0 : number(reminder.get("reminderCount"));
            long readCount = reminder == null ? 0 : number(reminder.get("readCount"));
            item.put("reminderCount", reminderCount);
            item.put("lastRemindedAt", reminder == null ? "" : String.valueOf(reminder.getOrDefault("lastRemindedAt", "")));
            item.put("reminderStatus", reminderCount == 0 ? "未提醒" : readCount > 0 ? "已读" : "未读");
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
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", owners.size());
        summary.put("submitted", submitted);
        summary.put("missing", Math.max(owners.size() - submitted, 0));
        summary.put("reminded", rows.stream().filter(row -> number(row.get("reminderCount")) > 0).count());
        summary.put("submitRate", owners.isEmpty() ? "0%" : String.format(Locale.ROOT, "%.1f%%", submitted * 100.0 / owners.size()));
        summary.put("callTarget", callTarget);
        summary.put("callActual", callActual);
        summary.put("callConnected", callConnected);
        summary.put("callRate", callActual == 0 ? "0%" : String.format(Locale.ROOT, "%.1f%%", callConnected * 100.0 / callActual));
        summary.put("intentTarget", intentTarget);
        summary.put("intentActual", intentActual);
        summary.put("wechatTarget", wechatTarget);
        summary.put("wechatActual", wechatActual);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", period);
        data.put("day", day);
        data.put("date", date.toString());
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        data.put("summary", summary);
        data.put("rows", rows);
        data.put("analysis", analysis(summary, rows));
        return data;
    }

    private Map<String, Object> summarizeOwner(Map<String, Object> owner, List<Map<String, Object>> items) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("ownerId", longValue(owner.get("id")));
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
        row.put("callRate", callActual == 0 ? "0%" : String.format(Locale.ROOT, "%.1f%%", callConnected * 100.0 / callActual));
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

    private String buildReportContent(Map<String, Object> data) {
        @SuppressWarnings("unchecked")
        Map<String, Object> summary = (Map<String, Object>) data.getOrDefault("summary", Map.of());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> rows = (List<Map<String, Object>>) data.getOrDefault("rows", List.of());
        StringBuilder text = new StringBuilder();
        text.append("一、基础信息\n")
                .append("日期：").append(data.get("date")).append("\n")
                .append("统计周期：").append(data.get("period")).append("\n")
                .append("生成时间：").append(data.get("generatedAt")).append("\n\n");
        text.append("二、总体概览\n")
                .append("应提交人数：").append(summary.getOrDefault("total", 0)).append("\n")
                .append("已提交人数：").append(summary.getOrDefault("submitted", 0)).append("\n")
                .append("未提交人数：").append(summary.getOrDefault("missing", 0)).append("\n")
                .append("提交率：").append(summary.getOrDefault("submitRate", "0%")).append("\n")
                .append("今日已提醒：").append(summary.getOrDefault("reminded", 0)).append("\n\n");
        text.append("三、销售过程数据\n")
                .append("电话目标/实际：").append(summary.getOrDefault("callTarget", 0)).append(" / ").append(summary.getOrDefault("callActual", 0)).append("\n")
                .append("接通数量：").append(summary.getOrDefault("callConnected", 0)).append("\n")
                .append("整体接通率：").append(summary.getOrDefault("callRate", "0%")).append("\n")
                .append("意向客户目标/实际：").append(summary.getOrDefault("intentTarget", 0)).append(" / ").append(summary.getOrDefault("intentActual", 0)).append("\n")
                .append("微信新增目标/实际：").append(summary.getOrDefault("wechatTarget", 0)).append(" / ").append(summary.getOrDefault("wechatActual", 0)).append("\n\n");
        text.append("四、人员明细\n");
        for (Map<String, Object> row : rows) {
            text.append(row.get("ownerName")).append("：").append(row.get("status"))
                    .append("，电话 ").append(row.get("callActual")).append("/").append(row.get("callTarget"))
                    .append("，接通率 ").append(row.get("callRate"))
                    .append("，意向 ").append(row.get("intentActual")).append("/").append(row.get("intentTarget"))
                    .append("，微信 ").append(row.get("wechatActual")).append("/").append(row.get("wechatTarget"))
                    .append("，提醒 ").append(row.get("reminderStatus"))
                    .append("，最后提交 ").append(String.valueOf(row.getOrDefault("savedAt", "")).isBlank() ? "未提交" : row.get("savedAt"))
                    .append("\n");
        }
        text.append("\n五、异常与待跟进\n").append(analysis(summary, rows)).append("\n");
        return text.toString();
    }

    private String analysis(Map<String, Object> summary, List<Map<String, Object>> rows) {
        List<String> missing = rows.stream().filter(row -> !Boolean.TRUE.equals(row.get("submitted"))).map(row -> String.valueOf(row.get("ownerName"))).toList();
        List<String> watch = rows.stream().filter(row -> "待关注".equals(String.valueOf(row.get("status")))).map(row -> String.valueOf(row.get("ownerName"))).toList();
        StringBuilder text = new StringBuilder();
        text.append("今日工作日报应提交 ").append(summary.getOrDefault("total", 0))
                .append(" 人，已提交 ").append(summary.getOrDefault("submitted", 0))
                .append(" 人，提交率 ").append(summary.getOrDefault("submitRate", "0%"))
                .append("。电话实际完成 ").append(summary.getOrDefault("callActual", 0))
                .append(" 次，整体接通率 ").append(summary.getOrDefault("callRate", "0%"))
                .append("；意向客户 ").append(summary.getOrDefault("intentActual", 0))
                .append(" 个，微信新增 ").append(summary.getOrDefault("wechatActual", 0)).append(" 个。");
        if (!missing.isEmpty()) text.append("\n未提交人员：").append(String.join("、", missing)).append("。");
        if (!watch.isEmpty()) text.append("\n待关注人员：").append(String.join("、", watch)).append("。");
        text.append("\n明日建议：优先提醒未提交人员补录；对电话完成不足和接通率偏低人员做过程复盘；跟进意向客户转化并沉淀有效沟通话术。");
        return text.toString();
    }

    @SuppressWarnings("unchecked")
    private void savePersonalDailyReports(Map<String, Object> data, LocalDate date, String period,
                                          Long operatorId, String operatorName) {
        List<Map<String, Object>> rows = (List<Map<String, Object>>) data.getOrDefault("rows", List.of());
        for (Map<String, Object> row : rows) {
            Long ownerId = longValue(row.get("ownerId"));
            if (ownerId == null) continue;
            String ownerName = String.valueOf(row.getOrDefault("ownerName", "销售顾问"));
            String content = """
                    日期：%s
                    电话数量：目标 %s，实际 %s，接通 %s，接通率 %s
                    意向客户：目标 %s，实际 %s
                    微信数量：目标 %s，实际 %s
                    其他：%s
                    状态：%s
                    """.formatted(date, row.getOrDefault("callTarget", 0), row.getOrDefault("callActual", 0),
                    row.getOrDefault("callConnected", 0), row.getOrDefault("callRate", "0%"),
                    row.getOrDefault("intentTarget", 0), row.getOrDefault("intentActual", 0),
                    row.getOrDefault("wechatTarget", 0), row.getOrDefault("wechatActual", 0),
                    row.getOrDefault("otherText", ""), row.getOrDefault("status", "未提交"));
            upsertReport(ownerName + "工作日报 " + date, PERSONAL_DAILY_REPORT_TYPE, date.toString(), "个人日报",
                    content, toJson(row), ownerId, ownerName, operatorId, operatorName);
        }
    }

    private void savePeriodReport(String reportType, LocalDate start, LocalDate end, YearMonth comparisonMonth) {
        Map<String, Object> data = aggregatePeriod(start, end);
        Map<String, Object> previous = comparisonMonth == null ? Map.of() : aggregatePeriod(comparisonMonth.atDay(1), comparisonMonth.atEndOfMonth());
        long calls = number(data.get("callActual"));
        long connected = number(data.get("callConnected"));
        long previousCalls = number(previous.get("callActual"));
        long previousConnected = number(previous.get("callConnected"));
        data.put("callMoM", percentChange(calls, previousCalls));
        data.put("connectedMoM", percentChange(connected, previousConnected));
        data.put("startDate", start.toString());
        data.put("endDate", end.toString());
        String period = WEEKLY_REPORT_TYPE.equals(reportType) ? weekLabel(start) : YearMonth.from(start).toString();
        String title = WEEKLY_REPORT_TYPE.equals(reportType) ? "团队周报 " + start + "至" + end : "团队月报 " + YearMonth.from(start);
        String content = """
                统计周期：%s 至 %s
                电话目标：%s
                电话数量：%s
                接通数量：%s
                接通率：%s
                意向客户：%s
                新增微信：%s
                电话环比：%s
                接通环比：%s
                日报完整度：%s
                """.formatted(start, end, data.get("callTarget"), calls, connected, data.get("callRate"),
                data.get("intentActual"), data.get("wechatActual"), data.get("callMoM"),
                data.get("connectedMoM"), data.get("completeness"));
        upsertReport(title, reportType, period, "销售团队", content, toJson(data), 0L, "运营", 0L, "系统自动生成");
    }

    private Map<String, Object> aggregatePeriod(LocalDate start, LocalDate end) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select owner_id, max(owner_name) owner_name,
                  sum(case when project='电话数量' then ifnull(target_count,0) else 0 end) call_target,
                  sum(case when project='电话数量' then ifnull(actual_count,0) else 0 end) call_actual,
                  sum(case when project='电话数量' then ifnull(connected_count,0) else 0 end) call_connected,
                  sum(case when project='意向客户' then ifnull(actual_count,0) else 0 end) intent_actual,
                  sum(case when project='微信数量' then ifnull(actual_count,0) else 0 end) wechat_actual,
                  count(distinct date(finalized_at)) submitted_days
                from biz_work_daily
                where deleted=0 and finalized_at is not null and date(finalized_at) between ? and ?
                group by owner_id order by owner_name
                """, start, end);
        long callTarget = 0, callActual = 0, callConnected = 0, intentActual = 0, wechatActual = 0, submittedDays = 0;
        for (Map<String, Object> row : rows) {
            callTarget += number(row.get("call_target")); callActual += number(row.get("call_actual"));
            callConnected += number(row.get("call_connected")); intentActual += number(row.get("intent_actual"));
            wechatActual += number(row.get("wechat_actual")); submittedDays += number(row.get("submitted_days"));
        }
        long expectedDays = start.datesUntil(end.plusDays(1)).filter(this::isWorkday).filter(d -> d.getDayOfWeek().getValue() <= 5).count();
        long expectedRecords = expectedDays * Math.max(salesConsultants().size(), 1);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("callTarget", callTarget); data.put("callActual", callActual); data.put("callConnected", callConnected);
        data.put("callRate", callActual == 0 ? "0%" : String.format(Locale.ROOT, "%.1f%%", callConnected * 100.0 / callActual));
        data.put("intentActual", intentActual); data.put("wechatActual", wechatActual); data.put("rows", rows);
        data.put("completeness", expectedRecords == 0 ? "0%" : String.format(Locale.ROOT, "%.1f%%", Math.min(100.0, submittedDays * 100.0 / expectedRecords)));
        return data;
    }

    private boolean shouldGenerateWeekly(LocalDate date) {
        if (date.getDayOfWeek().getValue() > 5 || !isWorkday(date)) return false;
        LocalDate friday = date.with(DayOfWeek.FRIDAY);
        return date.datesUntil(friday.plusDays(1)).skip(1).noneMatch(this::isWorkday);
    }

    private boolean isWorkday(LocalDate date) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select is_workday from sys_work_calendar where work_date=?", date);
        if (!rows.isEmpty()) return number(rows.get(0).get("is_workday")) == 1;
        return date.getDayOfWeek().getValue() <= 5;
    }

    private String percentChange(long current, long previous) {
        if (previous == 0) return current == 0 ? "0%" : "--";
        return String.format(Locale.ROOT, "%+.1f%%", (current - previous) * 100.0 / previous);
    }

    private void upsertReport(String title, String type, String period, String scope, String content, String snapshot,
                              Long ownerId, String ownerName, Long operatorId, String operatorName) {
        Long id = existingReportId(title, type, period);
        if (id == null) {
            jdbcTemplate.update("""
                    insert into biz_operation_report(title, report_type, period_label, report_scope, content, status,
                      owner_id, owner_name, source_label, source_snapshot_json, generated_at, generated_by, generated_by_name, deleted)
                    values(?,?,?,?,?,'已提交',?,?,?, ?, now(), ?, ?, 0)
                    """, title, type, period, scope, content, ownerId, ownerName,
                    "work daily metrics and automatic period aggregation", snapshot, operatorId, operatorName);
        } else {
            jdbcTemplate.update("""
                    update biz_operation_report set content=?, status='已提交', source_snapshot_json=?, generated_at=now(),
                      generated_by=?, generated_by_name=?, updated_at=now() where id=? and deleted=0
                    """, content, snapshot, operatorId, operatorName, id);
        }
    }

    private Long existingReportId(String title, String type, String period) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id from biz_operation_report
                where deleted=0 and title=? and report_type=? and period_label=?
                order by id desc limit 1
                """, title, type, period);
        return rows.isEmpty() ? null : longValue(rows.get(0).get("id"));
    }

    private Long existingReportId(String title, String period) {
        return existingReportId(title, SALES_DAILY_SUMMARY_REPORT_TYPE, period);
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    private long number(Object value) {
        if (value == null) return 0L;
        try {
            return Math.round(Double.parseDouble(String.valueOf(value)));
        } catch (NumberFormatException ignored) {
            return 0L;
        }
    }

    private Long longValue(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private String weekLabel(LocalDate date) {
        LocalDate start = date.with(DayOfWeek.MONDAY);
        LocalDate end = start.plusDays(6);
        WeekFields fields = WeekFields.ISO;
        int week = start.get(fields.weekOfWeekBasedYear());
        int year = start.get(fields.weekBasedYear());
        return year + "年第" + pad(week) + "周（" + CN_DATE.format(start) + "-" + CN_DATE.format(end) + "）";
    }

    private String pad(int value) {
        return String.format(Locale.ROOT, "%02d", value);
    }
}
