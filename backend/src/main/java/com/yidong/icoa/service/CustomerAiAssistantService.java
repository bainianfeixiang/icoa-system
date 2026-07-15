package com.yidong.icoa.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CustomerAiAssistantService {
    private final CustomerAiProfileService customerAiProfileService;
    private final DeepSeekClient deepSeekClient;
    private final DataScopeService dataScopeService;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    @Value("${icoa.ai.customer-profile.enabled:false}")
    private boolean enabled;

    @Value("${icoa.ai.customer-profile.provider:deepseek}")
    private String provider;

    public CustomerAiAssistantService(CustomerAiProfileService customerAiProfileService,
                                      DeepSeekClient deepSeekClient,
                                      DataScopeService dataScopeService,
                                      JdbcTemplate jdbcTemplate,
                                      ObjectMapper objectMapper) {
        this.customerAiProfileService = customerAiProfileService;
        this.deepSeekClient = deepSeekClient;
        this.dataScopeService = dataScopeService;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> assessment(Long customerId, Map<String, Object> user) {
        return assessmentFromProfile(customerAiProfileService.getProfile(customerId, user));
    }

    public Map<String, Object> generateAssessment(Long customerId, Map<String, Object> user) {
        return assessmentFromProfile(customerAiProfileService.generateProfile(customerId, user, true));
    }

    public Map<String, Object> chat(Long customerId, Map<String, Object> request, Map<String, Object> user) {
        long startedAt = System.currentTimeMillis();
        Map<String, Object> profile = customerAiProfileService.getProfile(customerId, user);
        String message = redact(truncate(text(request.get("message")), 800));
        if (message.isBlank()) throw new IllegalArgumentException("message is required");

        String fallback = localReply(message, profile);
        String reply = fallback;
        String source = "rule";
        String model = "";
        String status = "fallback";
        String error = null;

        if (enabled && deepSeekClient.isEnabled(provider)) {
            try {
                List<Map<String, String>> messages = conversation(request, message);
                reply = deepSeekClient.chatCompletion(systemPrompt(profile), messages);
                if (reply == null || reply.isBlank()) reply = fallback;
                else {
                    reply = reply.trim();
                    source = "deepseek";
                    model = deepSeekClient.modelName();
                    status = "success";
                }
            } catch (Exception ex) {
                error = truncate(ex.getMessage(), 500);
            }
        }

        audit(customerId, status, model, System.currentTimeMillis() - startedAt, error, user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reply", reply);
        result.put("source", source);
        result.put("model", model);
        result.put("profileId", profile.get("id"));
        result.put("stale", Boolean.TRUE.equals(profile.get("stale")));
        result.put("suggestions", List.of("为什么这样评判？", "当前最大风险是什么？", "下一步应该怎么跟进？", "生成一段沟通话术"));
        return result;
    }

    public Map<String, Object> assessmentFromProfile(Map<String, Object> profile) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (String key : List.of("id", "score", "grade", "confidence", "assessmentConclusion",
                "dimensions", "positiveSignals", "riskSignals", "evidenceGaps", "nextAction",
                "evidenceIds", "source", "status", "model", "generatedAt", "stale", "enabled")) {
            if (profile.containsKey(key)) result.put(key, profile.get(key));
        }
        result.putIfAbsent("assessmentConclusion", profile.get("summary"));
        result.putIfAbsent("grade", profile.get("opportunityLevel"));
        return result;
    }

    private String systemPrompt(Map<String, Object> profile) {
        Map<String, Object> context = new LinkedHashMap<>();
        for (String key : List.of("score", "grade", "confidence", "assessmentConclusion", "summary",
                "dimensions", "positiveSignals", "riskSignals", "evidenceGaps", "dealJudgement",
                "nextAction", "riskChain", "suggestedQuestions", "evidence")) {
            if (profile.containsKey(key)) context.put(key, profile.get(key));
        }
        return """
                You are the customer-profile operations assistant for an enterprise certification consultancy.
                Reply in Simplified Chinese. Use only the supplied anonymized profile and numbered evidence as facts.
                Explain the current assessment, risks and next action. Distinguish facts from suggestions.
                Never invent identity, contact details, budget, price, deadline, certification outcome or deal probability.
                If evidence is insufficient, explicitly say which information needs confirmation.
                Keep the answer within 80 to 260 Chinese characters. Do not use Markdown tables.
                Current anonymized customer assessment JSON:
                """ + toJson(context);
    }

    private List<Map<String, String>> conversation(Map<String, Object> request, String message) {
        List<Map<String, String>> result = new ArrayList<>();
        Object value = request.get("history");
        if (value instanceof List<?> list) {
            int start = Math.max(0, list.size() - 6);
            for (int i = start; i < list.size(); i++) {
                if (!(list.get(i) instanceof Map<?, ?> row)) continue;
                String role = text(row.get("role"));
                String content = redact(truncate(text(row.get("text")), 600));
                if (("user".equals(role) || "assistant".equals(role)) && !content.isBlank()) {
                    result.add(Map.of("role", role, "content", content));
                }
            }
        }
        if (result.isEmpty() || !message.equals(result.get(result.size() - 1).get("content"))) {
            result.add(Map.of("role", "user", "content", message));
        }
        return result;
    }

    @SuppressWarnings("unchecked")
    private String localReply(String message, Map<String, Object> profile) {
        String conclusion = text(profile.get("assessmentConclusion"));
        if (conclusion.isBlank()) conclusion = text(profile.get("summary"));
        String nextAction = text(profile.get("nextAction"));
        List<String> risks = profile.get("riskSignals") instanceof List<?> list
                ? (List<String>) list : List.of();
        if (containsAny(message, "风险", "障碍", "阻碍")) {
            return risks.isEmpty() ? "当前证据中没有明确风险结论，建议继续确认预算、决策角色和时间节点。"
                    : "当前主要风险：" + String.join("；", risks) + "。";
        }
        if (containsAny(message, "下一步", "跟进", "行动")) {
            return nextAction.isBlank() ? "建议先确认需求范围、预算、决策角色和下一次沟通时间。" : nextAction;
        }
        if (containsAny(message, "为什么", "依据", "评分", "评判")) {
            return "综合评分为" + text(profile.get("score")) + "分，评判为“" + text(profile.get("grade"))
                    + "”。" + conclusion;
        }
        return conclusion + (nextAction.isBlank() ? "" : " 下一步：" + nextAction);
    }

    private void audit(Long customerId, String status, String model, long latency, String error,
                       Map<String, Object> user) {
        try {
            jdbcTemplate.update("""
                    insert into biz_customer_ai_audit(customer_id,request_type,status,provider,model,latency_ms,
                      prompt_tokens,completion_tokens,total_tokens,error_message,created_by)
                    values(?,'assistant',?,?,?,?,0,0,0,?,?)
                    """, customerId, status, provider, model, latency, error,
                    dataScopeService.currentUserId(user));
        } catch (Exception ignored) {
            // Assistant availability must not depend on audit persistence.
        }
    }

    private String toJson(Map<String, Object> value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ignored) {
            return "{}";
        }
    }

    private String redact(String value) {
        return value.replaceAll("(?<!\\d)1[3-9]\\d{9}(?!\\d)", "[phone]")
                .replaceAll("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}", "[email]");
    }

    private boolean containsAny(String source, String... values) {
        for (String value : values) if (source.contains(value)) return true;
        return false;
    }

    private String truncate(String value, int max) {
        if (value == null) return "";
        return value.length() <= max ? value : value.substring(0, max);
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
