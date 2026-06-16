package com.yidong.icoa.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.WeekFields;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class SalesDailyReminderScheduler {
    private static final DateTimeFormatter CN_DATE = DateTimeFormatter.ofPattern("yyyy年MM月dd日");
    private static final String[] WORK_DAYS = {"周一", "周二", "周三", "周四", "周五", "周六", "周日"};

    private final JdbcTemplate jdbcTemplate;
    private final NotificationService notificationService;
    private final boolean enabled;

    public SalesDailyReminderScheduler(JdbcTemplate jdbcTemplate,
                                       NotificationService notificationService,
                                       @Value("${icoa.sales-daily-reminder.enabled:true}") boolean enabled) {
        this.jdbcTemplate = jdbcTemplate;
        this.notificationService = notificationService;
        this.enabled = enabled;
    }

    @Scheduled(cron = "${icoa.sales-daily-reminder.cron:0 30 17 * * ?}", zone = "Asia/Shanghai")
    public void remindMissingSalesDaily() {
        if (!enabled) return;
        LocalDate date = LocalDate.now();
        remindMissingSalesDaily(date, "auto", "系统自动提醒");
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
