package com.yidong.icoa.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class OperationReportService {

    private static final DateTimeFormatter EXPORT_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private final JdbcTemplate jdbcTemplate;

    public OperationReportService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // ======================== Shared helpers ========================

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
            }
        }
        return total;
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

    public record PeriodRange(String type, String mode, LocalDate start, LocalDate endExclusive, String label) {}

    // ======================== Period normalization ========================

    public PeriodRange normalizeWeekly(String startDate, String endDate) {
        LocalDate now = LocalDate.now();
        if (startDate != null && !startDate.isBlank() && endDate != null && !endDate.isBlank()) {
            LocalDate start = LocalDate.parse(startDate);
            LocalDate end = LocalDate.parse(endDate);
            if (end.isBefore(start)) end = start;
            return new PeriodRange("weekly", "custom", start, end.plusDays(1), start + " 至 " + end);
        }
        LocalDate start = now.with(DayOfWeek.MONDAY);
        int weekNumber = (start.getDayOfYear() - 1) / 7 + 1;
        return new PeriodRange("weekly", "week", start, start.plusDays(7),
                now.getYear() + "年第" + weekNumber + "周");
    }

    public PeriodRange normalizeMonthly(Integer year, Integer month) {
        LocalDate now = LocalDate.now();
        int y = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        int m = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
        LocalDate start = LocalDate.of(y, m, 1);
        return new PeriodRange("monthly", "month", start, start.plusMonths(1),
                y + "年" + m + "月");
    }

    // ======================== Core stats (shared) ========================

    public Map<String, Object> buildCoreWorkReportStats(PeriodRange range) {
        Map<String, Object> workReport = new LinkedHashMap<>();
        workReport.put("employees", rows("""
                select u.id userId, u.real_name employeeName,
                       if(count(w.id)>0,'已提交','未提交') submitStatus,
                       ifnull(sum(case when w.project like '%电话%' then w.actual_count else 0 end),0) callCount,
                       ifnull(sum(case when w.project like '%电话%' then w.connected_count else 0 end),0) connectedCount,
                       ifnull(sum(case when w.project like '%微信%' then w.target_count else 0 end),0) targetWechatCount,
                       ifnull(sum(case when w.project like '%微信%' then w.actual_count else 0 end),0) actualWechatCount,
                       ifnull(sum(case when w.project like '%意向%' then w.target_count else 0 end),0) targetIntentCount,
                       ifnull(sum(case when w.project like '%意向%' then w.actual_count else 0 end),0) actualIntentCount
                from sys_user u
                left join biz_work_daily w on w.deleted=0 and w.owner_id=u.id
                  and (w.period_label=? or (date(w.updated_at)>=? and date(w.updated_at)<?))
                where ifnull(u.status,'enabled')='enabled'
                group by u.id,u.real_name
                order by submitStatus desc, actualIntentCount desc, actualWechatCount desc, callCount desc
                """, range.label(), range.start(), range.endExclusive()));
        return workReport;
    }

    // ======================== Weekly Stats ========================

    public Map<String, Object> buildWeeklyStats(PeriodRange range) {
        LocalDate endDate = range.endExclusive().minusDays(1);
        Object[] periodArgs = new Object[]{range.start(), range.endExclusive()};

        // ---- Work report stats (from biz_work_daily) ----
        Map<String, Object> workReport = buildCoreWorkReportStats(range);

        // ---- Certification alerts with fine-grained buckets ----
        Map<String, Object> certificationAlerts = buildCertificationAlerts();

        // ---- New contracts this period ----
        Map<String, Object> contracts = buildContractPipeline(range);

        // ---- Opportunity management ----
        Map<String, Object> opportunities = buildOpportunityStats(range);

        // ---- Projects summary ----
        Map<String, Object> projects = buildProjectsSummary(periodArgs);

        // ---- Summary KPIs ----
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("callCount", sumMetric(workReport, "employees", "callCount"));
        summary.put("connectedCount", sumMetric(workReport, "employees", "connectedCount"));
        summary.put("targetWechatCount", sumMetric(workReport, "employees", "targetWechatCount"));
        summary.put("actualWechatCount", sumMetric(workReport, "employees", "actualWechatCount"));
        summary.put("targetIntentCount", sumMetric(workReport, "employees", "targetIntentCount"));
        summary.put("actualIntentCount", sumMetric(workReport, "employees", "actualIntentCount"));
        summary.put("certOverdueCount", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date < curdate()"));
        summary.put("certExpiring7Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 7 day)"));
        summary.put("certExpiring15Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between date_add(curdate(), interval 8 day) and date_add(curdate(), interval 15 day)"));
        summary.put("certExpiring30Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between date_add(curdate(), interval 16 day) and date_add(curdate(), interval 30 day)"));
        summary.put("certExpiring60Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between date_add(curdate(), interval 31 day) and date_add(curdate(), interval 60 day)"));
        summary.put("contractCount", count("select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractAmount", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractPaymentAmount", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractNetSalesAmount", money("select ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("projectCount", count("select count(*) from biz_project where deleted=0"));
        summary.put("projectPeriodNewCount", projects.get("periodNewCount"));
        summary.put("projectPeriodCompletedCount", projects.get("periodCompletedCount"));
        summary.put("trackingOpportunityCount", count("select count(*) from biz_opportunity where deleted=0 and ifnull(archived,0)=0"));
        summary.put("periodNewOpportunityCount", count("select count(*) from biz_opportunity where deleted=0 and created_at>=? and created_at<?", periodArgs));
        summary.put("periodFollowOpportunityCount", count("select count(distinct r.opportunity_id) from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0 where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?", periodArgs));
        summary.put("periodFollowRecordCount", count("select count(*) from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0 where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?", periodArgs));
        summary.put("wonArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='成交'"));
        summary.put("wonArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='成交' and archive_date>=? and archive_date<?", periodArgs));
        summary.put("lostArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='丢单'"));
        summary.put("lostArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='丢单' and archive_date>=? and archive_date<?", periodArgs));

        // ---- Build response ----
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
        data.put("opportunities", opportunities);
        data.put("certificationAlerts", certificationAlerts);
        data.put("newContracts", contracts.get("recent"));
        data.put("sourceLabel", "工作周报 + 商机管理 + 认证跟踪 + 合同管理");
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return data;
    }

    // ======================== Monthly Stats ========================

    public Map<String, Object> buildMonthlyStats(PeriodRange range) {
        LocalDate endDate = range.endExclusive().minusDays(1);
        Object[] periodArgs = new Object[]{range.start(), range.endExclusive()};

        // ---- Work report monthly aggregation ----
        Map<String, Object> workReport = buildCoreWorkReportStats(range);

        // ---- Week-over-week trends within the month ----
        List<Map<String, Object>> weeklyTrends = buildMonthlyWeekTrends(range);

        // ---- Month-over-month comparison ----
        Map<String, Object> monthOverMonth = buildMonthOverMonthComparison(range);

        // ---- Certification summary ----
        Map<String, Object> certificationSummary = buildMonthlyCertificationSummary(periodArgs);

        // ---- Contract pipeline ----
        Map<String, Object> contractPipeline = buildContractPipeline(range);

        // ---- Opportunity management ----
        Map<String, Object> opportunities = buildOpportunityStats(range);

        // ---- Projects summary ----
        Map<String, Object> projects = buildProjectsSummary(periodArgs);

        // ---- Summary KPIs ----
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("callCount", sumMetric(workReport, "employees", "callCount"));
        summary.put("connectedCount", sumMetric(workReport, "employees", "connectedCount"));
        summary.put("targetWechatCount", sumMetric(workReport, "employees", "targetWechatCount"));
        summary.put("actualWechatCount", sumMetric(workReport, "employees", "actualWechatCount"));
        summary.put("targetIntentCount", sumMetric(workReport, "employees", "targetIntentCount"));
        summary.put("actualIntentCount", sumMetric(workReport, "employees", "actualIntentCount"));
        summary.put("contractCount", count("select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractAmount", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractPaymentAmount", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractNetSalesAmount", money("select ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractUnpaidAmount", money("select ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) from biz_contract where deleted=0"));
        summary.put("certOverdueCount", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date < curdate()"));
        summary.put("certExpiringCount", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 60 day)"));
        summary.put("trackingOpportunityCount", count("select count(*) from biz_opportunity where deleted=0 and ifnull(archived,0)=0"));
        summary.put("periodNewOpportunityCount", count("select count(*) from biz_opportunity where deleted=0 and created_at>=? and created_at<?", periodArgs));
        summary.put("periodFollowOpportunityCount", count("select count(distinct r.opportunity_id) from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0 where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?", periodArgs));
        summary.put("periodFollowRecordCount", count("select count(*) from biz_opportunity_follow_record r join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0 where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?", periodArgs));
        summary.put("wonArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='成交'"));
        summary.put("wonArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='成交' and archive_date>=? and archive_date<?", periodArgs));
        summary.put("lostArchiveTotal", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='丢单'"));
        summary.put("lostArchivePeriod", count("select count(*) from biz_opportunity where deleted=0 and archived=1 and result_status='丢单' and archive_date>=? and archive_date<?", periodArgs));
        summary.put("projectPeriodNewCount", projects.get("periodNewCount"));
        summary.put("projectPeriodCompletedCount", projects.get("periodCompletedCount"));
        summary.put("projectCount", count("select count(*) from biz_project where deleted=0"));

        // ---- Build response ----
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", Map.of(
                "type", range.type(),
                "mode", range.mode(),
                "label", range.label(),
                "startDate", String.valueOf(range.start()),
                "endDate", String.valueOf(endDate)
        ));
        data.put("summary", summary);
        data.put("trends", Map.of(
                "weeks", weeklyTrends,
                "monthOverMonth", monthOverMonth
        ));
        data.put("workReport", workReport);
        data.put("certificationSummary", certificationSummary);
        data.put("contractPipeline", contractPipeline);
        data.put("opportunities", opportunities);
        data.put("sourceLabel", "工作周报 + 商机管理 + 认证跟踪 + 合同管理 + 环比趋势");
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return data;
    }

    // ======================== Staff Work Weeklies ========================

    public List<Map<String, Object>> aggregateStaffWorkWeeklies(String periodLabel) {
        if (periodLabel == null || periodLabel.isBlank()) {
            // Default to current week
            PeriodRange currentWeek = normalizeWeekly(null, null);
            periodLabel = currentWeek.label();
        }
        return rows("""
                select r.id, r.title, r.period_label as period, r.owner_name as owner,
                       r.status, r.content,
                       date_format(r.generated_at, '%Y-%m-%d %H:%i') as `generated`,
                       date_format(r.updated_at, '%Y-%m-%d %H:%i') as `updated`
                from biz_operation_report r
                where r.deleted=0 and r.report_type='工作周报' and r.period_label=?
                order by r.updated_at desc
                limit 200
                """, periodLabel);
    }

    // ======================== Certification Alerts ========================

    public Map<String, Object> buildCertificationAlerts() {
        Map<String, Object> alerts = new LinkedHashMap<>();

        alerts.put("overdue", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(curdate(), expiry_date) overdueDays,
                       coalesce(nullif(owner_name,''),'未分配') ownerName, status
                from biz_certification
                where deleted=0 and expiry_date is not null and expiry_date < curdate()
                order by expiry_date asc
                limit 50
                """));

        alerts.put("within7Days", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(expiry_date, curdate()) daysLeft,
                       coalesce(nullif(owner_name,''),'未分配') ownerName, status,
                       next_review_date nextReviewDate
                from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date between curdate() and date_add(curdate(), interval 7 day)
                order by expiry_date asc
                limit 50
                """));

        alerts.put("within15Days", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(expiry_date, curdate()) daysLeft,
                       coalesce(nullif(owner_name,''),'未分配') ownerName, status
                from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date between date_add(curdate(), interval 8 day)
                                     and date_add(curdate(), interval 15 day)
                order by expiry_date asc
                limit 50
                """));

        alerts.put("within30Days", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(expiry_date, curdate()) daysLeft,
                       coalesce(nullif(owner_name,''),'未分配') ownerName, status
                from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date between date_add(curdate(), interval 16 day)
                                     and date_add(curdate(), interval 30 day)
                order by expiry_date asc
                limit 50
                """));

        alerts.put("within60Days", rows("""
                select id, certified_company customerName, certification_subject certificationType,
                       expiry_date expiryDate, datediff(expiry_date, curdate()) daysLeft,
                       coalesce(nullif(owner_name,''),'未分配') ownerName, status
                from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date between date_add(curdate(), interval 31 day)
                                     and date_add(curdate(), interval 60 day)
                order by expiry_date asc
                limit 50
                """));

        // Summary counts
        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("overdue", alerts.get("overdue") instanceof List<?> l ? l.size() : 0);
        counts.put("within7Days", alerts.get("within7Days") instanceof List<?> l ? l.size() : 0);
        counts.put("within15Days", alerts.get("within15Days") instanceof List<?> l ? l.size() : 0);
        counts.put("within30Days", alerts.get("within30Days") instanceof List<?> l ? l.size() : 0);
        counts.put("within60Days", alerts.get("within60Days") instanceof List<?> l ? l.size() : 0);
        alerts.put("counts", counts);

        return alerts;
    }

    // ======================== Opportunity Stats ========================

    public Map<String, Object> buildOpportunityStats(PeriodRange range) {
        Object[] periodArgs = new Object[]{range.start(), range.endExclusive()};
        Map<String, Object> data = new LinkedHashMap<>();

        // Per-employee opportunity breakdown
        data.put("employees", rows("""
                select coalesce(nullif(owner_name,''),'未分配') employeeName,
                       count(*) totalOpportunityCount,
                       sum(case when created_at>=? and created_at<? then 1 else 0 end) periodNewOpportunityCount,
                       sum(case when ifnull(archived,0)=0 then 1 else 0 end) trackingOpportunityCount,
                       sum(case when ifnull(archived,0)=1 and result_status='成交' then 1 else 0 end) wonArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='成交' and archive_date>=? and archive_date<? then 1 else 0 end) wonArchivePeriod,
                       sum(case when ifnull(archived,0)=1 and result_status='丢单' then 1 else 0 end) lostArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='丢单' and archive_date>=? and archive_date<? then 1 else 0 end) lostArchivePeriod
                from biz_opportunity
                where deleted=0
                group by coalesce(nullif(owner_name,''),'未分配')
                order by trackingOpportunityCount desc, periodNewOpportunityCount desc
                """, range.start(), range.endExclusive(), range.start(), range.endExclusive(), range.start(), range.endExclusive()));

        // Follow-up summary
        data.put("followSummary", rows("""
                select coalesce(nullif(o.owner_name,''),'未分配') employeeName,
                       count(distinct r.opportunity_id) periodFollowOpportunityCount,
                       count(r.id) periodFollowRecordCount
                from biz_opportunity_follow_record r
                join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0
                where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?
                group by coalesce(nullif(o.owner_name,''),'未分配')
                order by periodFollowRecordCount desc
                """, periodArgs));

        return data;
    }

    // ======================== Contract Pipeline ========================

    public Map<String, Object> buildContractPipeline(PeriodRange range) {
        Object[] periodArgs = new Object[]{range.start(), range.endExclusive()};
        Map<String, Object> pipeline = new LinkedHashMap<>();

        pipeline.put("recent", rows("""
                select id, contract_no contractNo, contract_name contractName, customer_name customerName,
                       coalesce(nullif(created_by_name,''),'未分配') ownerName, sign_date signDate,
                       contract_amount contractAmount, purchase_amount settlementAmount,
                       ifnull(contract_amount,0)-ifnull(purchase_amount,0) netSalesAmount,
                       payment_amount periodPaymentAmount,
                       greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0) unpaidAmount,
                       contract_status contractStatus, payment_status paymentStatus
                from biz_contract
                where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?
                order by sign_date desc, updated_at desc
                limit 100
                """, periodArgs));

        pipeline.put("byStatus", rows("""
                select ifnull(contract_status,'未标记') status, count(*) count,
                       ifnull(sum(contract_amount),0) amount,
                       ifnull(sum(payment_amount),0) paymentAmount
                from biz_contract
                where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?
                group by ifnull(contract_status,'未标记')
                order by count desc, amount desc
                """, periodArgs));

        pipeline.put("employeeSummary", rows("""
                select coalesce(nullif(created_by_name,''),'未分配') employeeName,
                       count(*) contractCount,
                       ifnull(sum(contract_amount),0) contractAmount,
                       ifnull(sum(purchase_amount),0) settlementAmount,
                       ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount,
                       ifnull(sum(payment_amount),0) periodPaymentAmount,
                       ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) unpaidAmount
                from biz_contract
                where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?
                group by coalesce(nullif(created_by_name,''),'未分配')
                order by contractAmount desc
                """, periodArgs));

        return pipeline;
    }

    // ======================== Monthly Certification Summary ========================

    private Map<String, Object> buildMonthlyCertificationSummary(Object[] periodArgs) {
        Map<String, Object> summary = new LinkedHashMap<>();

        // Certifications completed (status=通过认证) in this period
        summary.put("handledThisMonth", count("""
                select count(*) from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date >= ? and expiry_date < ?
                """, periodArgs));

        // Certifications due this month
        summary.put("dueThisMonth", count("""
                select count(*) from biz_certification
                where deleted=0 and expiry_date is not null
                  and expiry_date >= curdate() and expiry_date < date_add(curdate(), interval 1 month)
                """));

        summary.put("overdue", count("""
                select count(*) from biz_certification
                where deleted=0 and expiry_date is not null and expiry_date < curdate()
                """));

        // By certification type
        summary.put("byType", rows("""
                select ifnull(certification_subject,'未标记') type, count(*) count
                from biz_certification
                where deleted=0 and expiry_date is not null
                group by ifnull(certification_subject,'未标记')
                order by count desc
                limit 20
                """));

        return summary;
    }

    // ======================== Projects Summary ========================

    private Map<String, Object> buildProjectsSummary(Object[] periodArgs) {
        Map<String, Object> projects = new LinkedHashMap<>();
        projects.put("periodNewCount", count(
                "select count(*) from biz_project where deleted=0 and created_at>=? and created_at<?", periodArgs));
        projects.put("periodCompletedCount", count(
                "select count(*) from biz_project where deleted=0 and actual_finish_date>=? and actual_finish_date<?", periodArgs));
        return projects;
    }

    // ======================== Monthly Week Trends ========================

    private List<Map<String, Object>> buildMonthlyWeekTrends(PeriodRange range) {
        List<Map<String, Object>> trends = new ArrayList<>();
        LocalDate cursor = range.start();
        int weekNum = 1;
        while (cursor.isBefore(range.endExclusive())) {
            LocalDate weekEnd = cursor.plusDays(7);
            if (weekEnd.isAfter(range.endExclusive())) {
                weekEnd = range.endExclusive();
            }
            Object[] args = new Object[]{cursor, weekEnd};
            Map<String, Object> week = new LinkedHashMap<>();
            week.put("week", "第" + weekNum + "周");
            week.put("startDate", String.valueOf(cursor));
            week.put("endDate", String.valueOf(weekEnd.minusDays(1)));
            week.put("callCount", sumWorkDailyMetric(cursor, weekEnd, "actual_count", "电话"));
            week.put("connectedCount", sumWorkDailyMetric(cursor, weekEnd, "connected_count", "电话"));
            week.put("actualWechatCount", sumWorkDailyMetric(cursor, weekEnd, "actual_count", "微信"));
            week.put("actualIntentCount", sumWorkDailyMetric(cursor, weekEnd, "actual_count", "意向"));
            week.put("contractCount", count(
                    "select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", args));
            week.put("contractAmount", money(
                    "select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", args));
            trends.add(week);
            cursor = weekEnd;
            weekNum++;
        }
        return trends;
    }

    private long sumWorkDailyMetric(LocalDate start, LocalDate end, String metricCol, String projectPattern) {
        Long val = jdbcTemplate.queryForObject(
                "select ifnull(sum(" + metricCol + "),0) from biz_work_daily where deleted=0"
                        + " and project like ? and date(updated_at)>=? and date(updated_at)<?",
                Long.class, "%" + projectPattern + "%", start, end);
        return val == null ? 0L : val;
    }

    // ======================== Month-over-Month Comparison ========================

    private Map<String, Object> buildMonthOverMonthComparison(PeriodRange range) {
        LocalDate prevStart = range.start().minusMonths(1);
        LocalDate prevEnd = range.start(); // exclusive
        Object[] currArgs = new Object[]{range.start(), range.endExclusive()};
        Object[] prevArgs = new Object[]{prevStart, prevEnd};

        Map<String, Object> comparison = new LinkedHashMap<>();
        comparison.put("previousLabel", prevStart.getYear() + "年" + prevStart.getMonthValue() + "月");

        // Contract metrics
        long prevContractCount = count(
                "select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", prevArgs);
        long currContractCount = count(
                "select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", currArgs);

        BigDecimal prevContractAmount = money(
                "select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", prevArgs);
        BigDecimal currContractAmount = money(
                "select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", currArgs);

        // Work daily metrics
        long prevCallCount = sumWorkDailyMetric(prevStart, prevEnd, "actual_count", "电话");
        long currCallCount = sumWorkDailyMetric(range.start(), range.endExclusive(), "actual_count", "电话");
        long prevWechatCount = sumWorkDailyMetric(prevStart, prevEnd, "actual_count", "微信");
        long currWechatCount = sumWorkDailyMetric(range.start(), range.endExclusive(), "actual_count", "微信");
        long prevIntentCount = sumWorkDailyMetric(prevStart, prevEnd, "actual_count", "意向");
        long currIntentCount = sumWorkDailyMetric(range.start(), range.endExclusive(), "actual_count", "意向");

        comparison.put("contractCount", Map.of("previous", prevContractCount, "current", currContractCount,
                "change", percentChange(prevContractCount, currContractCount)));
        comparison.put("contractAmount", Map.of("previous", prevContractAmount, "current", currContractAmount,
                "change", percentChangeDecimal(prevContractAmount, currContractAmount)));
        comparison.put("callCount", Map.of("previous", prevCallCount, "current", currCallCount,
                "change", percentChange(prevCallCount, currCallCount)));
        comparison.put("wechatCount", Map.of("previous", prevWechatCount, "current", currWechatCount,
                "change", percentChange(prevWechatCount, currWechatCount)));
        comparison.put("intentCount", Map.of("previous", prevIntentCount, "current", currIntentCount,
                "change", percentChange(prevIntentCount, currIntentCount)));

        return comparison;
    }

    private String percentChange(long prev, long curr) {
        if (prev == 0) return curr == 0 ? "持平" : (curr > 0 ? "+∞" : "-∞");
        double change = (double) (curr - prev) / prev * 100;
        return String.format("%+.1f%%", change);
    }

    private String percentChangeDecimal(BigDecimal prev, BigDecimal curr) {
        if (prev.compareTo(BigDecimal.ZERO) == 0) {
            return curr.compareTo(BigDecimal.ZERO) == 0 ? "持平" : (curr.compareTo(BigDecimal.ZERO) > 0 ? "+∞" : "-∞");
        }
        double change = curr.subtract(prev).doubleValue() / prev.doubleValue() * 100;
        return String.format("%+.1f%%", change);
    }

    // ======================== Legacy full stats (backward compat) ========================

    public Map<String, Object> buildOperationStats(PeriodRange range) {
        LocalDate endDate = range.endExclusive().minusDays(1);
        Object[] periodArgs = new Object[]{range.start(), range.endExclusive()};

        Map<String, Object> workReport = buildCoreWorkReportStats(range);

        Map<String, Object> customers = new LinkedHashMap<>();
        customers.put("employees", rows("""
                select case
                         when pool_type='private' then coalesce(nullif(owner_name,''),'未分配')
                         else coalesce(nullif(public_source_owner_name,''),'未分配')
                       end employeeName,
                       sum(case when pool_type='private' then 1 else 0 end) privateCurrentCount,
                       sum(case when pool_type='private' and created_at>=? and created_at<? then 1 else 0 end) privatePeriodNewCount,
                       sum(case when pool_type='public' then 1 else 0 end) publicCurrentCount,
                       sum(case when pool_type='public' and created_at>=? and created_at<? then 1 else 0 end) publicPeriodNewCount
                from crm_customer
                where deleted=0
                group by case
                           when pool_type='private' then coalesce(nullif(owner_name,''),'未分配')
                           else coalesce(nullif(public_source_owner_name,''),'未分配')
                         end
                order by privateCurrentCount desc, publicCurrentCount desc
                """, range.start(), range.endExclusive(), range.start(), range.endExclusive()));

        Map<String, Object> opportunities = new LinkedHashMap<>();
        opportunities.put("employees", rows("""
                select coalesce(nullif(owner_name,''),'未分配') employeeName,
                       count(*) totalOpportunityCount,
                       sum(case when created_at>=? and created_at<? then 1 else 0 end) periodNewOpportunityCount,
                       sum(case when ifnull(archived,0)=0 then 1 else 0 end) trackingOpportunityCount,
                       sum(case when ifnull(archived,0)=1 and result_status='成交' then 1 else 0 end) wonArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='成交' and archive_date>=? and archive_date<? then 1 else 0 end) wonArchivePeriod,
                       sum(case when ifnull(archived,0)=1 and result_status='丢单' then 1 else 0 end) lostArchiveTotal,
                       sum(case when ifnull(archived,0)=1 and result_status='丢单' and archive_date>=? and archive_date<? then 1 else 0 end) lostArchivePeriod
                from biz_opportunity
                where deleted=0
                group by coalesce(nullif(owner_name,''),'未分配')
                order by trackingOpportunityCount desc, periodNewOpportunityCount desc
                """, range.start(), range.endExclusive(), range.start(), range.endExclusive(), range.start(), range.endExclusive()));
        opportunities.put("followSummary", rows("""
                select coalesce(nullif(o.owner_name,''),'未分配') employeeName,
                       count(distinct r.opportunity_id) periodFollowOpportunityCount,
                       count(r.id) periodFollowRecordCount
                from biz_opportunity_follow_record r
                join biz_opportunity o on o.id=r.opportunity_id and o.deleted=0
                where r.deleted=0 and coalesce(r.follow_date,date(r.created_at))>=? and coalesce(r.follow_date,date(r.created_at))<?
                group by coalesce(nullif(o.owner_name,''),'未分配')
                order by periodFollowRecordCount desc
                """, periodArgs));

        Map<String, Object> certifications = buildCertificationAlerts();

        Map<String, Object> contracts = buildContractPipeline(range);

        Map<String, Object> projects = buildProjectsSummary(periodArgs);
        projects.put("summary", rows("""
                select ifnull(project_type,'未标记') projectType, count(*) count,
                       ifnull(sum(project_amount),0) projectAmount,
                       ifnull(sum(purchase_amount),0) purchaseAmount,
                       ifnull(sum(net_sales_amount),0) netSalesAmount
                from biz_project
                where deleted=0
                group by ifnull(project_type,'未标记')
                order by count desc
                limit 20
                """));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("callCount", sumMetric(workReport, "employees", "callCount"));
        summary.put("connectedCount", sumMetric(workReport, "employees", "connectedCount"));
        summary.put("targetWechatCount", sumMetric(workReport, "employees", "targetWechatCount"));
        summary.put("actualWechatCount", sumMetric(workReport, "employees", "actualWechatCount"));
        summary.put("targetIntentCount", sumMetric(workReport, "employees", "targetIntentCount"));
        summary.put("actualIntentCount", sumMetric(workReport, "employees", "actualIntentCount"));
        summary.put("contractCount", count("select count(*) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractAmount", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("contractPaymentAmount", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and ifnull(sign_date,date(created_at))>=? and ifnull(sign_date,date(created_at))<?", periodArgs));
        summary.put("certOverdueCount", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date < curdate()"));
        summary.put("certExpiring7Count", count("select count(*) from biz_certification where deleted=0 and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 7 day)"));
        summary.put("projectCount", count("select count(*) from biz_project where deleted=0"));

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
        data.put("certifications", certifications);
        data.put("contracts", contracts);
        data.put("sourceLabel", "工作周报 + 认证跟踪 + 合同管理");
        data.put("generatedAt", LocalDateTime.now().format(EXPORT_TIME));
        return data;
    }
}
