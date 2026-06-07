package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private static final List<String> PROJECT_TYPE_ORDER = List.of("论文", "软著", "认证", "专利", "商标", "其他");

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public DashboardController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(
            @RequestParam(defaultValue = "year") String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer quarter,
            @RequestParam(required = false) Integer month,
            HttpServletRequest request) {
        PeriodSelection selection = normalizeSelection(period, year, quarter, month);
        Map<String, Object> user = dataScopeService.currentUser(request);
        try {
            String projectFilter = projectPeriodCondition(selection) + " and " + dataScopeService.scopeCondition(user, "", true);
            String projectJoinFilter = projectFilter.replace("ifnull(order_time, date(updated_at))", "ifnull(p.order_time, date(p.updated_at))");
            String certScope = dataScopeService.scopeCondition(user, "", true);
            String operatorScope = dataScopeService.scopeCondition(user, "", true);
            String paperScope = dataScopeService.scopeCondition(user, "", true);

            Map<String, Object> data = new LinkedHashMap<>();
            data.put("dataScope", dataScopeService.canViewAll(user) ? "all" : "mine");
            data.put("projectTotal", count("select count(*) from biz_project where deleted=0 and " + projectFilter));
            data.put("runningTotal", count("select count(*) from biz_project where deleted=0 and " + projectFilter + " and actual_finish_date is null"));
            data.put("finishedTotal", count("select count(*) from biz_project where deleted=0 and " + projectFilter + " and actual_finish_date is not null"));
            data.put("overdueTotal", count("select count(*) from biz_project where deleted=0 and " + projectFilter + " and actual_finish_date is null and planned_finish_date < curdate()"));
            data.put("taskTodo", count("""
                    select count(*)
                    from biz_task t
                    join biz_project p on p.id=t.project_id
                    where t.deleted=0 and p.deleted=0 and t.finished_at is null and ifnull(t.archived,0)=0 and
                    """ + projectJoinFilter));
            data.put("costTotal", money("""
                    select ifnull(sum(c.amount),0)
                    from biz_cost c
                    join biz_project p on p.id=c.project_id
                    where c.deleted=0 and p.deleted=0 and
                    """ + projectJoinFilter));
            data.put("projectAmount", money("select ifnull(sum(project_amount),0) from biz_project where deleted=0 and " + projectFilter));
            data.put("purchaseAmount", money("select ifnull(sum(purchase_amount),0) from biz_project where deleted=0 and " + projectFilter));
            data.put("netSalesAmount", money("select ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) from biz_project where deleted=0 and " + projectFilter));
            data.put("paymentAmount", money("select ifnull(sum(payment_amount),0) from biz_project where deleted=0 and " + projectFilter));
            data.put("unpaidAmount", money("select ifnull(sum(greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0)),0) from biz_project where deleted=0 and " + projectFilter));
            data.put("projectSummaryCards", projectSummaryCards(projectFilter));
            data.put("projectDrilldown", projectDrilldown(projectFilter));

            data.put("certTotal", count("select count(*) from biz_certification where deleted=0 and " + certScope));
            data.put("certReviewDue", count("select count(*) from biz_certification where deleted=0 and " + certScope + " and next_review_date is not null and next_review_date <= date_add(curdate(), interval 60 day)"));
            data.put("certReviewOverdue", count("select count(*) from biz_certification where deleted=0 and " + certScope + " and next_review_date is not null and next_review_date < curdate()"));
            data.put("certRevenue", money("select ifnull(sum(cert_price),0) from biz_certification where deleted=0 and " + certScope));
            data.put("certReviewStats", certReviewStats(certScope));
            data.put("certReviewList", certReviewList(certScope));

            data.put("operatorPatentTotal", count("select count(*) from biz_operator_patent where deleted=0 and " + operatorScope));
            data.put("operatorPatentUnpaid", count("select count(*) from biz_operator_patent where deleted=0 and " + operatorScope + " and ifnull(payment_amount,0) < ifnull(order_amount, ifnull(quote_amount,0))"));
            data.put("operatorPatentArchivePending", count("select count(*) from biz_operator_patent where deleted=0 and " + operatorScope + " and ifnull(archive_status,'') not in ('已上传','已归档','已补齐')"));
            data.put("operatorPatentQuoteTotal", money("select ifnull(sum(ifnull(order_amount, quote_amount)),0) from biz_operator_patent where deleted=0 and " + operatorScope));
            data.put("operatorPatentStatus", operatorPatentStatus(operatorScope));
            data.put("operatorPatentRecent", operatorPatentRecent(operatorScope));

            data.put("paperTotal", count("select count(*) from biz_paper_tracking where deleted=0 and " + paperScope));
            data.put("paperAccepted", count("select count(*) from biz_paper_tracking where deleted=0 and " + paperScope + " and acceptance_status in ('已收到','已上传','已录用','已接收')"));
            data.put("paperPublished", count("select count(*) from biz_paper_tracking where deleted=0 and " + paperScope + " and publish_date is not null"));
            data.put("paperIndexed", count("select count(*) from biz_paper_tracking where deleted=0 and " + paperScope + " and indexed_status='已检索'"));
            data.put("period", selection.period());
            data.put("year", selection.year());
            data.put("quarter", selection.quarter());
            data.put("month", selection.month());
            return ApiResponse.ok(data);
        } catch (Exception e) {
            return ApiResponse.ok(fallbackSummary(selection, user, e.getMessage()));
        }
    }

    private List<Map<String, Object>> projectDrilldown(String projectFilter) {
        return jdbcTemplate.queryForList(
                "select id, excel_seq, customer_name, project_name, project_type, business_time, order_time, "
                        + "project_amount, purchase_amount, (ifnull(project_amount,0)-ifnull(purchase_amount,0)) net_sales_amount, "
                        + "payment_amount, greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0) unpaid_amount, current_stage, owner_name "
                        + "from biz_project where deleted=0 and " + projectFilter + " "
                        + "order by project_type, ifnull(order_time, date(updated_at)) desc limit 100");
    }

    private Map<String, Object> certReviewStats(String certScope) {
        return jdbcTemplate.queryForMap("""
                select
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 31 and 60 then 1 else 0 end), 0) within60,
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 16 and 30 then 1 else 0 end), 0) within30,
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 0 and 15 then 1 else 0 end), 0) within15,
                  coalesce(sum(case when next_review_date < curdate() then 1 else 0 end), 0) overduePaused
                from biz_certification
                where deleted=0 and
                """ + certScope + """
                  and next_review_date is not null
                  and next_review_date <= date_add(curdate(), interval 60 day)
                """);
    }

    private List<Map<String, Object>> certReviewList(String certScope) {
        return jdbcTemplate.queryForList("""
                select id, certified_company, certification_body, certification_subject,
                       ifnull(customer_contact, '') customer_contact,
                       ifnull(customer_phone, '') customer_phone,
                       next_review_date,
                       datediff(next_review_date, curdate()) days_left,
                       case when next_review_date < curdate() then '逾期' else '正常' end certificate_status,
                       case
                         when next_review_date < curdate() then '逾期暂停'
                         when datediff(next_review_date, curdate()) <= 15 then '15天预警'
                         when datediff(next_review_date, curdate()) <= 30 then '30天预警'
                         else '60天预警'
                       end review_level
                from biz_certification
                where deleted=0 and
                """ + certScope + """
                  and next_review_date is not null
                  and next_review_date <= date_add(curdate(), interval 60 day)
                order by next_review_date asc
                limit 12
                """);
    }

    private List<Map<String, Object>> operatorPatentRecent(String scope) {
        return jdbcTemplate.queryForList(
                "select id, operator_customer, belong_company, patent_name, disclosure_status, search_report_status, "
                        + "payment_status, archive_status, current_progress, owner_name "
                        + "from biz_operator_patent "
                        + "where deleted=0 and " + scope + " "
                        + "order by updated_at desc limit 8");
    }

    private List<Map<String, Object>> projectSummaryCards(String projectFilter) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select project_type name, count(*) projectCount, ifnull(sum(project_amount),0) projectAmount, "
                        + "ifnull(sum(purchase_amount),0) purchaseAmount, "
                        + "ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount, "
                        + "ifnull(sum(payment_amount),0) paymentAmount, "
                        + "ifnull(sum(greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0)),0) unpaidAmount, "
                        + "sum(case when actual_finish_date is not null then 1 else 0 end) finishedCount, "
                        + "sum(case when actual_finish_date is null then 1 else 0 end) runningCount "
                        + "from biz_project where deleted=0 and " + projectFilter + " group by project_type");

        Map<String, Map<String, Object>> grouped = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            grouped.put(String.valueOf(row.get("name")), row);
        }
        List<Map<String, Object>> cards = new ArrayList<>();
        for (String type : PROJECT_TYPE_ORDER) {
            Map<String, Object> row = grouped.get(type);
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("name", type);
            card.put("projectCount", number(row, "projectCount"));
            card.put("projectAmount", decimal(row, "projectAmount"));
            card.put("purchaseAmount", decimal(row, "purchaseAmount"));
            card.put("netSalesAmount", decimal(row, "netSalesAmount"));
            card.put("paymentAmount", decimal(row, "paymentAmount"));
            card.put("unpaidAmount", decimal(row, "unpaidAmount"));
            card.put("finishedCount", number(row, "finishedCount"));
            card.put("runningCount", number(row, "runningCount"));
            cards.add(card);
        }
        return cards;
    }

    private Map<String, Object> operatorPatentStatus(String scope) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", count("select count(*) from biz_operator_patent where deleted=0 and " + scope));
        data.put("pendingDisclosure", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and disclosure_status in ('未提供','已通知','需补充')"));
        data.put("searching", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and search_report_status in ('未检索','检索中','需复核')"));
        data.put("writing", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and current_progress='撰写中'"));
        data.put("pendingSubmit", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and current_progress in ('待提交','待递交')"));
        data.put("authorized", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and current_progress='已授权'"));
        data.put("archivePending", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and ifnull(archive_status,'') not in ('已上传','已归档','已补齐')"));
        data.put("unpaid", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and ifnull(payment_amount,0) < ifnull(order_amount, ifnull(quote_amount,0))"));
        return data;
    }

    private Map<String, Object> fallbackSummary(PeriodSelection selection, Map<String, Object> user, String error) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("dataScope", dataScopeService.canViewAll(user) ? "all" : "mine");
        data.put("projectTotal", 0);
        data.put("runningTotal", 0);
        data.put("finishedTotal", 0);
        data.put("overdueTotal", 0);
        data.put("taskTodo", 0);
        data.put("costTotal", BigDecimal.ZERO);
        data.put("projectAmount", BigDecimal.ZERO);
        data.put("purchaseAmount", BigDecimal.ZERO);
        data.put("netSalesAmount", BigDecimal.ZERO);
        data.put("paymentAmount", BigDecimal.ZERO);
        data.put("unpaidAmount", BigDecimal.ZERO);
        data.put("projectSummaryCards", List.of());
        data.put("projectDrilldown", List.of());
        data.put("certTotal", 0);
        data.put("certReviewDue", 0);
        data.put("certReviewOverdue", 0);
        data.put("certRevenue", BigDecimal.ZERO);
        data.put("certReviewStats", Map.of("within60", 0, "within30", 0, "within15", 0, "overduePaused", 0));
        data.put("certReviewList", List.of());
        data.put("operatorPatentTotal", 0);
        data.put("operatorPatentUnpaid", 0);
        data.put("operatorPatentArchivePending", 0);
        data.put("operatorPatentQuoteTotal", BigDecimal.ZERO);
        data.put("operatorPatentStatus", Map.of());
        data.put("operatorPatentRecent", List.of());
        data.put("paperTotal", 0);
        data.put("paperAccepted", 0);
        data.put("paperPublished", 0);
        data.put("paperIndexed", 0);
        data.put("period", selection.period());
        data.put("year", selection.year());
        data.put("quarter", selection.quarter());
        data.put("month", selection.month());
        data.put("error", error);
        return data;
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private BigDecimal money(String sql) {
        BigDecimal value = jdbcTemplate.queryForObject(sql, BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    private String projectPeriodCondition(PeriodSelection selection) {
        if ("all".equals(selection.period())) return "1=1";
        String dateExpr = "ifnull(order_time, date(updated_at))";
        return switch (selection.period()) {
            case "quarter" -> "year(" + dateExpr + ")=" + selection.year() + " and quarter(" + dateExpr + ")=" + selection.quarter();
            case "month" -> "year(" + dateExpr + ")=" + selection.year() + " and month(" + dateExpr + ")=" + selection.month();
            default -> "year(" + dateExpr + ")=" + selection.year();
        };
    }

    private PeriodSelection normalizeSelection(String period, Integer year, Integer quarter, Integer month) {
        LocalDate now = LocalDate.now();
        String normalizedPeriod = switch (period == null ? "year" : period) {
            case "month", "quarter", "all" -> period;
            default -> "year";
        };
        int normalizedYear = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        int normalizedQuarter = quarter == null ? ((now.getMonthValue() - 1) / 3 + 1) : Math.max(1, Math.min(4, quarter));
        int normalizedMonth = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
        return new PeriodSelection(normalizedPeriod, normalizedYear, normalizedQuarter, normalizedMonth);
    }

    private long number(Map<String, Object> row, String key) {
        if (row == null || row.get(key) == null) return 0L;
        Object value = row.get(key);
        return value instanceof Number number ? number.longValue() : Long.parseLong(String.valueOf(value));
    }

    private BigDecimal decimal(Map<String, Object> row, String key) {
        if (row == null || row.get(key) == null) return BigDecimal.ZERO;
        Object value = row.get(key);
        if (value instanceof BigDecimal decimal) return decimal;
        if (value instanceof Number number) return BigDecimal.valueOf(number.doubleValue());
        return new BigDecimal(String.valueOf(value));
    }

    private record PeriodSelection(String period, int year, int quarter, int month) {}
}
