package com.yidong.icoa.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class AiChatService {
    private static final List<String> PROJECT_TYPE_ORDER = List.of("论文", "软著", "认证", "专利", "其他");
    private static final List<String> DISCLOSURE_PENDING = List.of("未提交", "已通知", "需补充");
    private static final List<String> PAPER_ACCEPTED = List.of("已收稿", "已录用");

    private final JdbcTemplate jdbcTemplate;
    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;

    @Value("${icoa.ai.provider:local}")
    private String aiProvider;

    public AiChatService(JdbcTemplate jdbcTemplate, DeepSeekClient deepSeekClient, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> chat(Map<String, Object> payload) {
        String message = text(payload.get("message"));
        PeriodSelection selection = resolveSelection(payload, message);
        List<String> intents = detectIntents(message);
        String intent = intents.isEmpty() ? "general" : intents.get(0);
        Map<String, Object> snapshot = buildSnapshot(selection);
        List<Map<String, String>> conversationMessages = extractConversationMessages(payload, message);
        snapshot.put("period", selection.period());
        snapshot.put("year", selection.year());
        snapshot.put("quarter", selection.quarter());
        snapshot.put("month", selection.month());

        AiReply reply = buildReply(message, selection, intents, snapshot, conversationMessages);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("reply", reply.content());
        data.put("intent", intent);
        data.put("intents", intents);
        data.put("period", selection.period());
        data.put("year", selection.year());
        data.put("quarter", selection.quarter());
        data.put("month", selection.month());
        data.put("provider", reply.provider());
        data.put("suggestions", suggestionsFor(intent, selection));
        return data;
    }

    private AiReply buildReply(String message, PeriodSelection selection, List<String> intents, Map<String, Object> snapshot, List<Map<String, String>> conversationMessages) {
        String localReply = buildLocalReply(message, selection, intents, snapshot);
        if (!deepSeekClient.isEnabled(aiProvider)) {
            return new AiReply(localReply, "local");
        }
        try {
            Map<String, Object> externalSnapshot = sanitizeForExternalAi(snapshot);
            List<Map<String, String>> externalMessages = sanitizeConversationForExternalAi(conversationMessages);
            String content = deepSeekClient.chatCompletion(buildExternalSystemPrompt(message, selection, intents, externalSnapshot), externalMessages);
            if (isBlank(content)) {
                return new AiReply(localReply, "local-fallback");
            }
            return new AiReply(content.trim(), "deepseek");
        } catch (Exception ignored) {
            return new AiReply(localReply, "local-fallback");
        }
    }

    private String buildSystemPrompt(PeriodSelection selection, List<String> intents, Map<String, Object> snapshot) {
        String snapshotJson = toJson(snapshot);
        return """
                你是“公司项目运营与成果资产管理系统”的首页AI助手。
                你的职责是基于系统提供的业务数据，用简洁、专业、可执行的中文回答。
                回答要求：
                1. 只能基于已提供的数据回答，不要编造不存在的业务事实。
                2. 首句必须明确当前统计周期：%s。
                3. 如果用户提到回款、未回款、年审、专利、论文、项目概览，要优先结合对应数据回答。
                4. 当数据为0或为空时，直接说明“当前暂无相关数据”。
                5. 回答控制在120到220字之间，优先给结论，再给重点风险或建议。
                6. 不要输出Markdown，不要使用表格。
                7. 如果问题和系统数据关联不强，先给出当前周期概览，再提示用户可追问项目、回款、认证年审、专利或论文。

                当前识别意图：%s
                当前业务数据JSON：
                %s
                """.formatted(periodLabel(selection), String.join(",", intents), snapshotJson);
    }

    private String toJson(Map<String, Object> snapshot) {
        try {
            return objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    private String buildExternalSystemPrompt(String message, PeriodSelection selection, List<String> intents, Map<String, Object> snapshot) {
        String snapshotJson = toJson(snapshot);
        String trendMode = isTrendQuestion(message)
                ? "The user is asking for customer, market, demand, or future trend analysis. You may provide business reasoning and practical suggestions based on the anonymized aggregate metrics plus general industry logic, but you must clearly distinguish system data from inference. Do not say the system has customer pipeline data unless it is present in the JSON."
                : "The user is mainly asking about internal operating data. Prioritize the anonymized metrics in the JSON.";
        return """
                You are the homepage AI assistant for a company project operations and achievement asset management system.
                Reply in Simplified Chinese.
                Use only the anonymized aggregate business data provided below as system facts.
                You may provide cautious business inference when the user asks about future customer trends, market demand, opportunities, risks, or growth direction.
                Never invent customer names, project names, company names, owners, contacts, or detailed pipeline records.
                Start with the current statistics period: %s.
                Keep the answer practical: conclusion first, then 2-4 concrete risks or actions.
                Do not use Markdown tables.
                If data is insufficient for a precise forecast, say so directly and provide a qualitative trend analysis plus what data should be tracked next.
                Mode instruction: %s
                Detected intents: %s
                Anonymized aggregate business data JSON:
                %s
                """.formatted(periodLabel(selection), trendMode, String.join(",", intents), snapshotJson);
    }

    private String buildExternalSystemPrompt(PeriodSelection selection, List<String> intents, Map<String, Object> snapshot) {
        String snapshotJson = toJson(snapshot);
        return """
                你是“公司项目运营与成果资产管理系统”的首页 AI 助手。
                你的职责是基于系统提供的脱敏业务数据，用简洁、专业、可执行的中文回答。
                回答要求：
                1. 只能基于已提供的数据回答，不要编造不存在的业务事实。
                2. 首句必须明确当前统计周期：%s。
                3. 如果用户提到回款、未回款、年审、专利、论文、项目概览，要优先结合对应数据回答。
                4. 当数据为 0 或为空时，直接说明“当前暂无相关数据”。
                5. 回答控制在 120 到 220 字之间，优先给结论，再给重点风险或建议。
                6. 不要输出 Markdown，不要使用表格。
                7. 系统数据已经脱敏。不要要求、猜测或输出客户名、项目名、公司名、负责人、联系方式等明细身份信息。
                8. 如果问题和系统数据关联不强，先给出当前周期概览，再提示用户可追问项目、回款、认证年审、专利或论文。
                当前识别意图：%s
                当前脱敏业务数据 JSON：
                %s
                """.formatted(periodLabel(selection), String.join(",", intents), snapshotJson);
    }

    private Map<String, Object> sanitizeForExternalAi(Map<String, Object> snapshot) {
        Map<String, Object> sanitized = new LinkedHashMap<>();
        putIfPresent(sanitized, snapshot, "period");
        putIfPresent(sanitized, snapshot, "year");
        putIfPresent(sanitized, snapshot, "quarter");
        putIfPresent(sanitized, snapshot, "month");
        putIfPresent(sanitized, snapshot, "projectTotal");
        putIfPresent(sanitized, snapshot, "projectAmount");
        putIfPresent(sanitized, snapshot, "paymentAmount");
        putIfPresent(sanitized, snapshot, "unpaidAmount");
        putIfPresent(sanitized, snapshot, "projectSummaryCards");
        putIfPresent(sanitized, snapshot, "certReviewStats");
        putIfPresent(sanitized, snapshot, "operatorPatentStatus");
        putIfPresent(sanitized, snapshot, "paperTotal");
        putIfPresent(sanitized, snapshot, "paperAccepted");
        putIfPresent(sanitized, snapshot, "paperPublished");
        putIfPresent(sanitized, snapshot, "paperIndexed");
        sanitized.put("certReviewDueDates", anonymizedCertReviewDates(snapshot.get("certReviewList")));
        sanitized.put("privacyScope", "only aggregate metrics and anonymized due dates; customer, project, company, owner and contact details are omitted");
        return sanitized;
    }

    private List<Map<String, Object>> anonymizedCertReviewDates(Object value) {
        List<Map<String, Object>> items = new ArrayList<>();
        int index = 1;
        for (Map<String, Object> row : list(value)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("item", "cert-" + index++);
            item.put("nextReviewDate", formatDate(row.get("next_review_date")));
            items.add(item);
        }
        return items;
    }

    private void putIfPresent(Map<String, Object> target, Map<String, Object> source, String key) {
        if (source.containsKey(key)) {
            target.put(key, source.get(key));
        }
    }

    private List<Map<String, String>> sanitizeConversationForExternalAi(List<Map<String, String>> conversationMessages) {
        List<Map<String, String>> sanitized = new ArrayList<>();
        if (conversationMessages == null) {
            return sanitized;
        }
        for (Map<String, String> message : conversationMessages) {
            String role = message == null ? "" : text(message.get("role"));
            String content = message == null ? "" : text(message.get("content"));
            if ("user".equals(role) && !content.isBlank()) {
                sanitized.add(Map.of("role", "user", "content", content));
            }
        }
        return sanitized;
    }

    private List<Map<String, String>> extractConversationMessages(Map<String, Object> payload, String message) {
        List<Map<String, String>> messages = new ArrayList<>();
        Object historyValue = payload.get("history");
        if (historyValue instanceof List<?> historyList) {
            int start = Math.max(0, historyList.size() - 8);
            for (int i = start; i < historyList.size(); i++) {
                Object item = historyList.get(i);
                if (!(item instanceof Map<?, ?> row)) {
                    continue;
                }
                String role = text(row.get("role"));
                String content = text(row.get("text"));
                if (content.isEmpty()) {
                    content = text(row.get("content"));
                }
                if (("user".equals(role) || "assistant".equals(role)) && !content.isBlank()) {
                    messages.add(Map.of("role", role, "content", content));
                }
            }
        }
        if (messages.isEmpty() && !message.isBlank()) {
            messages.add(Map.of("role", "user", "content", message));
        }
        return messages;
    }

    private PeriodSelection resolveSelection(Map<String, Object> payload, String message) {
        LocalDate now = LocalDate.now();
        String period = detectPeriod(message, normalizePeriod(text(payload.get("period"))));
        int year = intValue(payload.get("year"), now.getYear());
        int quarter = intValue(payload.get("quarter"), ((now.getMonthValue() - 1) / 3) + 1);
        int month = intValue(payload.get("month"), now.getMonthValue());
        year = Math.max(2000, Math.min(2100, year));
        quarter = Math.max(1, Math.min(4, quarter));
        month = Math.max(1, Math.min(12, month));
        return new PeriodSelection(period, year, quarter, month);
    }

    private Map<String, Object> buildSnapshot(PeriodSelection selection) {
        String projectPeriodCondition = projectPeriodCondition(selection);
        Map<String, Object> data = new LinkedHashMap<>();

        data.put("projectTotal", count("select count(*) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("projectAmount", money("select ifnull(sum(project_amount),0) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("paymentAmount", money("select ifnull(sum(payment_amount),0) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("purchaseAmount", money("select ifnull(sum(purchase_amount),0) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("netSalesAmount", money("select ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("unpaidAmount", money("select ifnull(sum(greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0)),0) from biz_project where deleted=0 and " + projectPeriodCondition));
        data.put("projectSummaryCards", projectSummary(projectPeriodCondition));

        data.put("certReviewStats", jdbcTemplate.queryForMap("""
                select
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 31 and 60 then 1 else 0 end), 0) within60,
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 16 and 30 then 1 else 0 end), 0) within30,
                  coalesce(sum(case when datediff(next_review_date, curdate()) between 0 and 15 then 1 else 0 end), 0) within15,
                  coalesce(sum(case when next_review_date < curdate() then 1 else 0 end), 0) overduePaused
                from biz_certification
                where deleted=0
                  and next_review_date is not null
                  and next_review_date <= date_add(curdate(), interval 60 day)
                """));
        data.put("certReviewList", jdbcTemplate.queryForList("""
                select id, certified_company, next_review_date,
                       datediff(next_review_date, curdate()) days_left,
                       case
                         when next_review_date < curdate() then '逾期暂停'
                         when datediff(next_review_date, curdate()) <= 15 then '15天预警'
                         when datediff(next_review_date, curdate()) <= 30 then '30天预警'
                         else '60天预警'
                       end review_level
                from biz_certification
                where deleted=0
                  and next_review_date is not null
                  and next_review_date <= date_add(curdate(), interval 60 day)
                order by next_review_date asc
                limit 12
                """));

        data.put("operatorPatentStatus", operatorPatentStatus());
        data.put("paperTotal", count("select count(*) from biz_paper_tracking where deleted=0"));
        data.put("paperAccepted", countWithParams(
                "select count(*) from biz_paper_tracking where deleted=0 and acceptance_status in (?, ?)",
                PAPER_ACCEPTED.toArray()
        ));
        data.put("paperPublished", count("select count(*) from biz_paper_tracking where deleted=0 and publish_date is not null"));
        data.put("paperIndexed", count("select count(*) from biz_paper_tracking where deleted=0 and indexed_status='已检索'"));
        return data;
    }

    private List<Map<String, Object>> projectSummary(String periodCondition) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select project_type name, "
                        + "count(*) projectCount, "
                        + "ifnull(sum(project_amount),0) projectAmount, "
                        + "ifnull(sum(purchase_amount),0) purchaseAmount, "
                        + "ifnull(sum(ifnull(project_amount,0)-ifnull(purchase_amount,0)),0) netSalesAmount, "
                        + "ifnull(sum(payment_amount),0) paymentAmount, "
                        + "ifnull(sum(greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0)),0) unpaidAmount "
                        + "from biz_project "
                        + "where deleted=0 and " + periodCondition + " "
                        + "group by project_type"
        );

        Map<String, Map<String, Object>> grouped = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            grouped.put(value(row, "name"), row);
        }

        List<Map<String, Object>> cards = new ArrayList<>();
        for (String type : PROJECT_TYPE_ORDER) {
            Map<String, Object> row = grouped.get(type);
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("name", type);
            card.put("projectCount", row == null ? 0L : num(row.get("projectCount")));
            card.put("projectAmount", row == null ? BigDecimal.ZERO : decimal(row.get("projectAmount")));
            card.put("purchaseAmount", row == null ? BigDecimal.ZERO : decimal(row.get("purchaseAmount")));
            card.put("netSalesAmount", row == null ? BigDecimal.ZERO : decimal(row.get("netSalesAmount")));
            card.put("paymentAmount", row == null ? BigDecimal.ZERO : decimal(row.get("paymentAmount")));
            card.put("unpaidAmount", row == null ? BigDecimal.ZERO : decimal(row.get("unpaidAmount")));
            cards.add(card);
        }
        return cards;
    }

    private Map<String, Object> operatorPatentStatus() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", count("select count(*) from biz_operator_patent where deleted=0"));
        data.put("pendingDisclosure", countWithParams(
                "select count(*) from biz_operator_patent where deleted=0 and disclosure_status in (?, ?, ?)",
                DISCLOSURE_PENDING.toArray()
        ));
        data.put("searching", count("select count(*) from biz_operator_patent where deleted=0 and search_report_status='检索中'"));
        data.put("writing", count("select count(*) from biz_operator_patent where deleted=0 and current_progress='撰写中'"));
        data.put("pendingSubmit", count("select count(*) from biz_operator_patent where deleted=0 and current_progress='待提交'"));
        data.put("authorized", count("select count(*) from biz_operator_patent where deleted=0 and current_progress='已授权'"));
        data.put("archivePending", count("select count(*) from biz_operator_patent where deleted=0 and archive_status not in ('已上传', '已归档')"));
        data.put("unpaid", count("select count(*) from biz_operator_patent where deleted=0 and payment_status<>'已回款'"));
        return data;
    }

    private String buildLocalReply(String message, PeriodSelection selection, List<String> intents, Map<String, Object> snapshot) {
        if (isBlank(message)) {
            return "你可以直接询问具体年份、季度或月份的项目情况、未回款、认证年审风险、专利进展或论文情况。";
        }
        if (containsAny(message, "你好", "您好", "hi", "hello", "在吗")) {
            return "在。我可以结合你当前选择的年份、季度或月份，回答项目金额、回款、认证年审、专利和论文进展。";
        }
        if (containsAny(message, "谢谢", "辛苦", "多谢")) {
            return "不客气。";
        }
        if (intents.isEmpty() || (intents.size() == 1 && "general".equals(intents.get(0)))) {
            return generalReply(snapshot, selection);
        }

        List<String> parts = new ArrayList<>();
        if (intents.contains("payment")) {
            parts.add(paymentReply(snapshot, selection));
        } else if (intents.contains("project")) {
            parts.add(projectReply(snapshot, selection));
        } else {
            parts.add(generalReply(snapshot, selection));
        }
        if (intents.contains("cert")) {
            parts.add(certReply(snapshot));
        }
        if (intents.contains("patent")) {
            parts.add(patentReply(snapshot));
        }
        if (intents.contains("paper")) {
            parts.add(paperReply(snapshot));
        }
        return String.join(" ", parts);
    }

    private String projectReply(Map<String, Object> snapshot, PeriodSelection selection) {
        return "按" + periodLabel(selection) + "统计，项目共 " + num(snapshot.get("projectTotal")) + " 个，金额合计 "
                + moneyText(snapshot.get("projectAmount")) + "，已回款 " + moneyText(snapshot.get("paymentAmount"))
                + "，未回款 " + moneyText(snapshot.get("unpaidAmount")) + "。分类情况：" + typeLine(list(snapshot.get("projectSummaryCards"))) + "。";
    }

    private String paymentReply(Map<String, Object> snapshot, PeriodSelection selection) {
        List<Map<String, Object>> cards = list(snapshot.get("projectSummaryCards"));
        String detail = cards.stream()
                .filter(row -> num(row.get("projectCount")) > 0 || decimal(row.get("unpaidAmount")).compareTo(BigDecimal.ZERO) > 0)
                .map(row -> value(row, "name") + "未回款" + moneyText(row.get("unpaidAmount")))
                .reduce((a, b) -> a + "，" + b)
                .orElse("当前暂无分类未回款数据");
        return "按" + periodLabel(selection) + "统计，已回款 " + moneyText(snapshot.get("paymentAmount"))
                + "，未回款 " + moneyText(snapshot.get("unpaidAmount")) + "。分类情况：" + detail + "。";
    }

    private String certReply(Map<String, Object> snapshot) {
        Map<String, Object> stats = map(snapshot.get("certReviewStats"));
        List<Map<String, Object>> list = list(snapshot.get("certReviewList"));
        String top = list.stream()
                .limit(3)
                .map(row -> value(row, "certified_company") + "(" + formatDate(row.get("next_review_date")) + ")")
                .reduce((a, b) -> a + "，" + b)
                .orElse("暂无");
        return "认证年审提醒：60天预警 " + num(stats.get("within60")) + " 项，30天预警 "
                + num(stats.get("within30")) + " 项，15天预警 " + num(stats.get("within15"))
                + " 项，逾期暂停 " + num(stats.get("overduePaused")) + " 项。重点关注：" + top + "。";
    }

    private String patentReply(Map<String, Object> snapshot) {
        Map<String, Object> stats = map(snapshot.get("operatorPatentStatus"));
        return "运营商专利动态：总计 " + num(stats.get("total")) + " 项，待交底 "
                + num(stats.get("pendingDisclosure")) + " 项，检索中 " + num(stats.get("searching"))
                + " 项，撰写中 " + num(stats.get("writing")) + " 项，待提交 " + num(stats.get("pendingSubmit"))
                + " 项，已授权 " + num(stats.get("authorized")) + " 项，档案待上传 "
                + num(stats.get("archivePending")) + " 项，未回款 " + num(stats.get("unpaid")) + " 项。";
    }

    private String paperReply(Map<String, Object> snapshot) {
        return "论文跟踪：总数 " + num(snapshot.get("paperTotal")) + " 篇，已录用 "
                + num(snapshot.get("paperAccepted")) + " 篇，已发表 " + num(snapshot.get("paperPublished"))
                + " 篇，已检索 " + num(snapshot.get("paperIndexed")) + " 篇。";
    }

    private String generalReply(Map<String, Object> snapshot, PeriodSelection selection) {
        return "按" + periodLabel(selection) + "统计：项目 " + num(snapshot.get("projectTotal")) + " 个，金额 "
                + moneyText(snapshot.get("projectAmount")) + "，已回款 " + moneyText(snapshot.get("paymentAmount"))
                + "，未回款 " + moneyText(snapshot.get("unpaidAmount")) + "。";
    }

    private List<String> suggestionsFor(String intent, PeriodSelection selection) {
        List<String> items = new ArrayList<>();
        items.add(periodLabelShort(selection) + "项目情况");
        items.add(periodLabelShort(selection) + "未回款");
        if ("cert".equals(intent)) {
            items.add("认证年审风险");
            items.add("近期年审提醒");
        } else if ("patent".equals(intent)) {
            items.add("专利待提交有哪些");
            items.add("专利未回款");
        } else if ("paper".equals(intent)) {
            items.add("论文已发表多少");
            items.add("论文推进情况");
        } else {
            items.add("认证年审风险");
            items.add("运营商专利进展");
        }
        return items;
    }

    private List<String> detectIntents(String message) {
        List<String> intents = new ArrayList<>();
        if (containsAny(message, "回款", "欠款", "未回款")) intents.add("payment");
        if (containsAny(message, "年审", "认证")) intents.add("cert");
        if (containsAny(message, "专利", "发明", "交底")) intents.add("patent");
        if (containsAny(message, "论文", "期刊", "发表")) intents.add("paper");
        if (containsAny(message, "项目", "大屏", "统计", "概览")) intents.add("project");
        if (intents.isEmpty()) intents.add("general");
        return intents;
    }

    private String detectPeriod(String message, String fallback) {
        if (containsAny(message, "全部", "总计", "所有")) return "all";
        if (containsAny(message, "本月", "这个月", "当月", "月度")) return "month";
        if (containsAny(message, "本季度", "这个季度", "季度")) return "quarter";
        if (containsAny(message, "今年", "本年", "全年", "年度")) return "year";
        return fallback;
    }

    private String normalizePeriod(String period) {
        String value = text(period).toLowerCase(Locale.ROOT);
        if ("all".equals(value) || "month".equals(value) || "quarter".equals(value) || "year".equals(value)) {
            return value;
        }
        return "year";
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

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private Long countWithParams(String sql, Object... params) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class, params);
        return value == null ? 0L : value;
    }

    private BigDecimal money(String sql) {
        BigDecimal value = jdbcTemplate.queryForObject(sql, BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    private BigDecimal decimal(Object value) {
        if (value == null) return BigDecimal.ZERO;
        if (value instanceof BigDecimal decimal) return decimal;
        if (value instanceof Number number) return BigDecimal.valueOf(number.doubleValue());
        return new BigDecimal(String.valueOf(value));
    }

    private String moneyText(Object value) {
        return decimal(value).setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private String typeLine(List<Map<String, Object>> cards) {
        return cards.stream()
                .filter(row -> num(row.get("projectCount")) > 0)
                .map(row -> value(row, "name") + num(row.get("projectCount")) + "个")
                .reduce((a, b) -> a + "，" + b)
                .orElse("暂无项目分类数据");
    }

    private String periodLabel(PeriodSelection selection) {
        return switch (selection.period()) {
            case "month" -> selection.year() + "年" + String.format("%02d", selection.month()) + "月";
            case "quarter" -> selection.year() + "年第" + selection.quarter() + "季度";
            case "all" -> "全部";
            default -> selection.year() + "年";
        };
    }

    private String periodLabelShort(PeriodSelection selection) {
        return switch (selection.period()) {
            case "month" -> selection.month() + "月";
            case "quarter" -> "Q" + selection.quarter();
            case "all" -> "全部";
            default -> selection.year() + "年";
        };
    }

    private String formatDate(Object value) {
        if (value instanceof Date date) {
            return date.toLocalDate().toString();
        }
        if (value instanceof LocalDate date) {
            return date.toString();
        }
        return text(value);
    }

    private int intValue(Object value, int fallback) {
        if (value instanceof Number number) return number.intValue();
        try {
            return value == null ? fallback : Integer.parseInt(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private boolean containsAny(String text, String... keywords) {
        String source = text == null ? "" : text;
        return Arrays.stream(keywords).anyMatch(source::contains);
    }

    private boolean isTrendQuestion(String message) {
        return containsAny(message,
                "\u5ba2\u6237",
                "\u8d8b\u52bf",
                "\u8d70\u52bf",
                "\u672a\u6765",
                "\u5e02\u573a",
                "\u9700\u6c42",
                "\u589e\u957f",
                "\u673a\u4f1a",
                "\u98ce\u9669",
                "\u9884\u6d4b",
                "\u62d3\u5ba2",
                "\u5ba2\u6e90");
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> map(Object value) {
        return value instanceof Map<?, ?> map ? (Map<String, Object>) map : Map.of();
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> list(Object value) {
        return value instanceof List<?> list ? (List<Map<String, Object>>) list : List.of();
    }

    private String value(Map<String, Object> row, String key) {
        Object value = row.get(key);
        return value == null ? "" : String.valueOf(value);
    }

    private long num(Object value) {
        if (value == null) return 0L;
        if (value instanceof Number number) return number.longValue();
        try {
            return new BigDecimal(String.valueOf(value)).longValue();
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private record PeriodSelection(String period, int year, int quarter, int month) {}

    private record AiReply(String content, String provider) {}
}
