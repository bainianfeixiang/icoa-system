package com.yidong.icoa.service;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {
    public static final String SALES_DAILY_MISSING = "sales_daily_missing";
    public static final String GLOBAL_POPUP = "global_popup";

    private final JdbcTemplate jdbcTemplate;

    public NotificationService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_user_notification (
                  id bigint primary key auto_increment,
                  receiver_id bigint not null,
                  receiver_name varchar(100) default null,
                  sender_id bigint default null,
                  sender_name varchar(100) default null,
                  notify_type varchar(64) not null,
                  send_mode varchar(32) not null default 'manual',
                  title varchar(200) not null,
                  content text default null,
                  biz_date date default null,
                  period_label varchar(120) default null,
                  work_day varchar(20) default null,
                  target_url varchar(255) default null,
                  reminder_key varchar(160) default null,
                  read_at datetime default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  unique key uk_notification_reminder_key (reminder_key),
                  index idx_notification_receiver (receiver_id, deleted, read_at),
                  index idx_notification_type_date (notify_type, biz_date)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('notifications:view','站内通知查看','button','dashboard:view','GET:/api/notifications/**;POST:/api/notifications/**',16,'enabled'),
                ('notifications:write','站内通知发送','button','operationTracking:view','POST:/api/operation-tracking/sales-daily/remind',134,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='GET:/api/notifications/**;POST:/api/notifications/**', status='enabled'
                where perm_code='notifications:view'
                """);
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='POST:/api/operation-tracking/sales-daily/remind', status='enabled'
                where perm_code='notifications:write'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('system_admin','notifications:view'),('system_admin','notifications:write'),
                ('super_admin','notifications:view'),('super_admin','notifications:write'),
                ('operation_manager','notifications:view'),('operation_manager','notifications:write'),
                ('business_admin','notifications:view'),('business_admin','notifications:write'),
                ('sales_consultant','notifications:view'),
                ('investment_manager','notifications:view'),
                ('investment_consultant','notifications:view')
                """);
    }

    public List<Map<String, Object>> unreadFor(Long receiverId) {
        return jdbcTemplate.queryForList("""
                select n.id, n.notify_type type, n.send_mode sendMode, n.title, n.content,
                       date_format(biz_date, '%Y-%m-%d') bizDate,
                       n.period_label period, n.work_day day, n.target_url targetUrl,
                       n.sender_id senderId, n.sender_name senderName,
                       ifnull(gp.content_format, 'text') contentFormat,
                       gp.attachment_name attachmentName,
                       gp.attachment_url attachmentUrl,
                       gp.attachment_type attachmentType,
                       date_format(n.created_at, '%Y-%m-%d %H:%i') createdAt
                from biz_user_notification n
                left join biz_global_popup gp on n.notify_type=? and n.reminder_key like concat('global_popup:', gp.id, ':%')
                where n.deleted=0 and n.read_at is null and n.receiver_id=?
                  and (
                    n.notify_type<>? or exists (
                      select 1 from biz_global_popup p
                      where p.deleted=0 and p.status='已发布'
                        and n.reminder_key=concat('global_popup:', p.id, ':', n.receiver_id)
                        and (p.effective_at is null or p.effective_at<=now())
                        and (p.expire_at is null or p.expire_at>=now())
                    )
                  )
                order by n.created_at desc, n.id desc
                limit 20
                """, GLOBAL_POPUP, receiverId, GLOBAL_POPUP);
    }

    public int markRead(Long id, Long receiverId) {
        return jdbcTemplate.update("""
                update biz_user_notification
                set read_at=now()
                where id=? and receiver_id=? and deleted=0 and read_at is null
                """, id, receiverId);
    }

    public Map<Long, Map<String, Object>> salesDailyReminderStats(LocalDate date) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select receiver_id,
                       count(*) reminderCount,
                       max(created_at) lastRemindedAt,
                       sum(case when read_at is not null then 1 else 0 end) readCount
                from biz_user_notification
                where deleted=0 and notify_type=? and biz_date=?
                group by receiver_id
                """, SALES_DAILY_MISSING, date);
        Map<Long, Map<String, Object>> result = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            Long receiverId = longOrNull(row.get("receiver_id"));
            if (receiverId == null) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("reminderCount", number(row.get("reminderCount")));
            item.put("lastRemindedAt", row.get("lastRemindedAt"));
            item.put("readCount", number(row.get("readCount")));
            result.put(receiverId, item);
        }
        return result;
    }

    public int createSalesDailyReminder(Long receiverId, String receiverName, Long senderId, String senderName,
                                        LocalDate bizDate, String periodLabel, String day, String remark,
                                        String sendMode) {
        if ("manual".equals(sendMode)) {
            Integer recent = jdbcTemplate.queryForObject("""
                    select count(*) from biz_user_notification
                    where deleted=0 and notify_type=? and receiver_id=? and biz_date=?
                      and created_at > date_sub(now(), interval 30 minute)
                    """, Integer.class, SALES_DAILY_MISSING, receiverId, bizDate);
            if (recent != null && recent > 0) return 0;
        }
        String title = "日报提交提醒";
        String content = (remark == null || remark.isBlank())
                ? "你今天的销售顾问日报尚未提交，请尽快补充并保存。"
                : remark;
        String reminderKey = "auto".equals(sendMode)
                ? SALES_DAILY_MISSING + ":auto:" + bizDate + ":" + receiverId
                : null;
        try {
            return jdbcTemplate.update("""
                    insert into biz_user_notification(receiver_id, receiver_name, sender_id, sender_name,
                      notify_type, send_mode, title, content, biz_date, period_label, work_day, target_url, reminder_key)
                    values(?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """, receiverId, receiverName, senderId, senderName, SALES_DAILY_MISSING, sendMode,
                    title, content, bizDate, periodLabel, day, "/operationTracking?salesDailyDate=" + bizDate, reminderKey);
        } catch (DuplicateKeyException ignored) {
            return 0;
        }
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private long number(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return 0L;
        try {
            return Math.round(Double.parseDouble(String.valueOf(value)));
        } catch (NumberFormatException ignored) {
            return 0L;
        }
    }
}
