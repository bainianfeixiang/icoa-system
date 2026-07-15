package com.yidong.icoa.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CustomerAiProfileService {
    private static final String PROMPT_VERSION = "customer-profile-v1";
    private static final DateTimeFormatter DISPLAY_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;
    private final DeepSeekClient deepSeekClient;
    private final ObjectMapper objectMapper;

    @Value("${icoa.ai.customer-profile.enabled:false}")
    private boolean enabled;

    @Value("${icoa.ai.customer-profile.provider:deepseek}")
    private String provider;

    @Value("${icoa.ai.customer-profile.max-communication-records:12}")
    private int maxCommunicationRecords;

    public CustomerAiProfileService(JdbcTemplate jdbcTemplate,
                                    DataScopeService dataScopeService,
                                    AuthService authService,
                                    DeepSeekClient deepSeekClient,
                                    ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
        this.deepSeekClient = deepSeekClient;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void ensureStorage() {
        jdbcTemplate.execute("""
                create table if not exists biz_customer_ai_profile (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  evidence_hash char(64) not null,
                  source varchar(32) not null,
                  status varchar(32) not null,
                  model varchar(100) default null,
                  prompt_version varchar(64) not null,
                  profile_json longtext not null,
                  error_message varchar(500) default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_customer_ai_profile_customer(customer_id, id),
                  index idx_customer_ai_profile_hash(customer_id, evidence_hash)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_customer_ai_evidence (
                  id bigint primary key auto_increment,
                  profile_id bigint not null,
                  evidence_code varchar(32) not null,
                  source_type varchar(32) not null,
                  content varchar(2000) not null,
                  created_at datetime not null default current_timestamp,
                  index idx_customer_ai_evidence_profile(profile_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_customer_ai_talk_track (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  profile_id bigint default null,
                  scene varchar(32) not null,
                  tone varchar(64) default null,
                  context_text varchar(1000) default null,
                  source varchar(32) not null,
                  model varchar(100) default null,
                  content text not null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_customer_ai_talk_customer(customer_id, id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_customer_ai_feedback (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  target_type varchar(32) not null,
                  target_id bigint default null,
                  rating varchar(16) not null,
                  comment varchar(1000) default null,
                  final_content text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_customer_ai_feedback_customer(customer_id, id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_customer_ai_audit (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  request_type varchar(32) not null,
                  status varchar(32) not null,
                  provider varchar(32) default null,
                  model varchar(100) default null,
                  latency_ms bigint not null default 0,
                  prompt_tokens int not null default 0,
                  completion_tokens int not null default 0,
                  total_tokens int not null default 0,
                  error_message varchar(500) default null,
                  created_by bigint default null,
                  created_at datetime not null default current_timestamp,
                  index idx_customer_ai_audit_customer(customer_id, id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        seedPermissions();
    }

    public Map<String, Object> getProfile(Long customerId, Map<String, Object> user) {
        Snapshot snapshot = buildSnapshot(customerId, user);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, evidence_hash evidenceHash, source, status, model, profile_json profileJson,
                       date_format(created_at,'%Y-%m-%d %H:%i') generatedAt
                from biz_customer_ai_profile
                where customer_id=?
                order by id desc limit 1
                """, customerId);
        if (rows.isEmpty()) {
            Map<String, Object> fallback = ruleProfile(snapshot, enabled ? "not-generated" : "disabled");
            fallback.put("stale", false);
            return fallback;
        }
        Map<String, Object> row = rows.get(0);
        Map<String, Object> cachedProfile = parseJson(text(row.get("profileJson")));
        Map<String, Object> profile = new LinkedHashMap<>(ruleProfile(snapshot,
                cachedProfile.isEmpty() ? "invalid-cache" : text(row.get("status"))));
        profile.putAll(cachedProfile);
        profile.put("id", row.get("id"));
        profile.put("source", row.get("source"));
        profile.put("status", row.get("status"));
        profile.put("model", row.get("model"));
        profile.put("generatedAt", row.get("generatedAt"));
        profile.put("stale", !snapshot.hash().equals(text(row.get("evidenceHash"))));
        profile.put("enabled", enabled && deepSeekClient.isEnabled(provider));
        profile.put("evidence", loadEvidence(longValue(row.get("id"))));
        return profile;
    }

    public Map<String, Object> generateProfile(Long customerId, Map<String, Object> user, boolean force) {
        Snapshot snapshot = buildSnapshot(customerId, user);
        if (!force) {
            List<Map<String, Object>> cached = jdbcTemplate.queryForList("""
                    select id from biz_customer_ai_profile
                    where customer_id=? and evidence_hash=? and status='ready'
                    order by id desc limit 1
                    """, customerId, snapshot.hash());
            if (!cached.isEmpty()) {
                return getProfile(customerId, user);
            }
        }

        if (!enabled || !deepSeekClient.isEnabled(provider)) {
            Map<String, Object> fallback = ruleProfile(snapshot, "disabled");
            fallback.put("enabled", false);
            fallback.put("stale", false);
            return fallback;
        }

        long started = System.currentTimeMillis();
        try {
            DeepSeekClient.CompletionResult completion = deepSeekClient.jsonCompletion(
                    profileSystemPrompt(), objectMapper.writeValueAsString(snapshot.externalPayload()), 1800);
            Map<String, Object> ai = normalizeAiProfile(parseJson(stripCodeFence(completion.content())),
                    ruleProfile(snapshot, "ready"));
            ai.put("source", "deepseek");
            ai.put("status", "ready");
            ai.put("model", completion.model());
            ai.put("promptVersion", PROMPT_VERSION);
            ai.put("generatedAt", DISPLAY_TIME.format(LocalDateTime.now()));
            ai.put("stale", false);
            ai.put("enabled", true);
            Long profileId = saveProfile(customerId, snapshot, ai, "deepseek", "ready",
                    completion.model(), null, user);
            saveEvidence(profileId, snapshot.evidence());
            ai.put("id", profileId);
            ai.put("evidence", snapshot.evidence());
            audit(customerId, "profile", "success", completion.model(),
                    System.currentTimeMillis() - started, completion.promptTokens(),
                    completion.completionTokens(), completion.totalTokens(), null, user);
            return ai;
        } catch (Exception e) {
            Map<String, Object> fallback = ruleProfile(snapshot, "fallback");
            fallback.put("source", "rule-fallback");
            fallback.put("status", "fallback");
            fallback.put("model", deepSeekClient.modelName());
            fallback.put("generatedAt", DISPLAY_TIME.format(LocalDateTime.now()));
            fallback.put("stale", false);
            fallback.put("enabled", true);
            Long profileId = saveProfile(customerId, snapshot, fallback, "rule-fallback", "fallback",
                    deepSeekClient.modelName(), safeError(e), user);
            saveEvidence(profileId, snapshot.evidence());
            fallback.put("id", profileId);
            fallback.put("evidence", snapshot.evidence());
            audit(customerId, "profile", "fallback", deepSeekClient.modelName(),
                    System.currentTimeMillis() - started, 0, 0, 0, safeError(e), user);
            return fallback;
        }
    }

    public Map<String, Object> generateTalkTrack(Long customerId, Map<String, Object> request,
                                                  Map<String, Object> user) {
        Snapshot snapshot = buildSnapshot(customerId, user);
        Map<String, Object> profile = getProfile(customerId, user);
        String scene = allowed(text(request.get("scene")),
                List.of("first", "clarify", "quote", "budget", "material", "contract", "silent", "lost"), "quote");
        String tone = truncate(text(request.get("tone")), 40);
        String context = sanitize(truncate(text(request.get("context")), 300), snapshot.customer());
        String script = fallbackTalkTrack(snapshot, scene, tone, context);
        String source = "rule";
        String model = "";
        long started = System.currentTimeMillis();
        DeepSeekClient.CompletionResult completion = null;
        String error = null;

        if (enabled && deepSeekClient.isEnabled(provider)) {
            try {
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("scene", scene);
                payload.put("tone", tone.isBlank() ? "稳健专业" : tone);
                payload.put("extraContext", context);
                payload.put("profile", externalProfile(profile));
                payload.put("evidence", snapshot.evidence());
                completion = deepSeekClient.jsonCompletion(talkTrackSystemPrompt(),
                        objectMapper.writeValueAsString(payload), 1200);
                Map<String, Object> generated = parseJson(stripCodeFence(completion.content()));
                String candidate = text(generated.get("script"));
                if (!candidate.isBlank()) {
                    script = truncate(candidate, 1800);
                    source = "deepseek";
                    model = completion.model();
                }
            } catch (Exception e) {
                source = "rule-fallback";
                model = deepSeekClient.modelName();
                error = safeError(e);
            }
        }

        Long profileId = longOrNull(profile.get("id"));
        jdbcTemplate.update("""
                insert into biz_customer_ai_talk_track(customer_id,profile_id,scene,tone,context_text,
                  source,model,content,created_by,created_by_name)
                values(?,?,?,?,?,?,?,?,?,?)
                """, customerId, profileId, scene, tone, context, source, model, script,
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long talkId = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        audit(customerId, "talk-track", error == null ? "success" : "fallback", model,
                System.currentTimeMillis() - started,
                completion == null ? 0 : completion.promptTokens(),
                completion == null ? 0 : completion.completionTokens(),
                completion == null ? 0 : completion.totalTokens(), error, user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", talkId);
        result.put("script", script);
        result.put("source", source);
        result.put("model", model);
        result.put("generatedAt", DISPLAY_TIME.format(LocalDateTime.now()));
        return result;
    }

    public Map<String, Object> feedback(Map<String, Object> body, Map<String, Object> user) {
        Long customerId = longOrNull(body.get("customerId"));
        if (customerId == null) throw new IllegalArgumentException("customerId is required");
        buildSnapshot(customerId, user);
        String targetType = allowed(text(body.get("targetType")), List.of("profile", "talk-track"), "profile");
        String rating = allowed(text(body.get("rating")), List.of("useful", "neutral", "not-useful"), "neutral");
        jdbcTemplate.update("""
                insert into biz_customer_ai_feedback(customer_id,target_type,target_id,rating,comment,
                  final_content,created_by,created_by_name)
                values(?,?,?,?,?,?,?,?)
                """, customerId, targetType, longOrNull(body.get("targetId")), rating,
                truncate(text(body.get("comment")), 1000), truncate(text(body.get("finalContent")), 5000),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        return Map.of("saved", true);
    }

    private Snapshot buildSnapshot(Long customerId, Map<String, Object> user) {
        boolean manager = dataScopeService.canViewAll(user);
        String businessLine = authService.hasRole(user, "investment_manager")
                || authService.hasRole(user, "investment_consultant") ? "investment" : "sales";
        List<Map<String, Object>> customers = jdbcTemplate.queryForList("""
                select id, customer_name customerName, contact_name contactName,
                       region, industry, source, service_interest serviceInterest,
                       customer_motive customerMotive, price_sensitivity priceSensitivity,
                       need_clarity needClarity, time_urgency timeUrgency,
                       decision_roles decisionRoles, demand_score demandScore,
                       demand_level demandLevel, customer_level customerLevel,
                       communication_status communicationStatus, status, deal_status dealStatus,
                       owner_id ownerId, owner_name ownerName, remark,
                       date_format(next_follow_date,'%Y-%m-%d') nextFollowDate,
                       date_format(last_follow_at,'%Y-%m-%d %H:%i') lastFollowAt,
                       date_format(created_at,'%Y-%m-%d %H:%i') createdAt,
                       date_format(updated_at,'%Y-%m-%d %H:%i') updatedAt
                from crm_customer
                where id=? and deleted=0 and pool_type='private'
                  and (owner_id=? or (? and ifnull(business_line,'sales')=?))
                """, customerId, dataScopeService.currentUserId(user), manager, businessLine);
        if (customers.isEmpty()) throw new IllegalArgumentException("record not found or forbidden");
        Map<String, Object> customer = customers.get(0);

        int limit = Math.max(1, Math.min(20, maxCommunicationRecords));
        List<Map<String, Object>> communications = jdbcTemplate.queryForList("""
                select date_format(communication_time,'%Y-%m-%d %H:%i') communicationTime,
                       communication_method communicationMethod, content
                from crm_customer_communication_record
                where customer_id=? and deleted=0
                order by communication_time desc, id desc
                limit %d
                """.formatted(limit), customerId);
        List<Map<String, Object>> opportunities = jdbcTemplate.queryForList("""
                select stage, amount, result_status resultStatus, next_action nextAction,
                       date_format(next_date,'%Y-%m-%d') nextDate, last_follow lastFollow,
                       date_format(updated_at,'%Y-%m-%d %H:%i') updatedAt
                from biz_opportunity
                where crm_customer_id=? and deleted=0
                order by updated_at desc, id desc limit 3
                """, customerId);

        List<Map<String, Object>> evidence = new ArrayList<>();
        int sequence = 1;
        evidence.add(evidence(sequence++, "customer", customerFact(customer)));
        for (Map<String, Object> row : communications) {
            String content = sanitize(text(row.get("content")), customer);
            evidence.add(evidence(sequence++, "communication",
                    text(row.get("communicationTime")) + " " + text(row.get("communicationMethod"))
                            + "：" + truncate(content, 800)));
        }
        for (Map<String, Object> row : opportunities) {
            evidence.add(evidence(sequence++, "opportunity",
                    "阶段=" + text(row.get("stage")) + "；结果=" + text(row.get("resultStatus"))
                            + "；金额=" + text(row.get("amount")) + "；下一步=" + sanitize(text(row.get("nextAction")), customer)
                            + "；日期=" + text(row.get("nextDate")) + "；最近跟进="
                            + sanitize(text(row.get("lastFollow")), customer)));
        }

        Map<String, Object> external = new LinkedHashMap<>();
        external.put("customerAlias", "客户企业A");
        external.put("facts", externalCustomerFacts(customer));
        external.put("evidence", evidence);
        return new Snapshot(customer, evidence, external, sha256(toJson(external)));
    }

    private Map<String, Object> ruleProfile(Snapshot snapshot, String status) {
        Map<String, Object> customer = snapshot.customer();
        String serviceInterest = text(customer.get("serviceInterest"));
        String nextFollowDate = text(customer.get("nextFollowDate"));
        String decisionRoles = text(customer.get("decisionRoles"));
        String motive = text(customer.get("customerMotive"));
        List<String> missing = new ArrayList<>();
        if (serviceInterest.isBlank()) missing.add("需求");
        if (decisionRoles.isBlank()) missing.add("决策角色");
        if (nextFollowDate.isBlank()) missing.add("跟进时间");
        if (motive.isBlank()) missing.add("购买动机");
        int demandFit = clampScore(intValue(customer.get("demandScore"), serviceInterest.isBlank() ? 48 : 72));
        int urgency = qualitativeScore(text(customer.get("timeUrgency")), 46);
        int clarity = qualitativeScore(text(customer.get("needClarity")), serviceInterest.isBlank() ? 42 : 68);
        int decision = decisionRoles.isBlank() ? 38 : 80;
        int price = priceAcceptanceScore(text(customer.get("priceSensitivity")));
        int score = Math.round((demandFit + urgency + clarity + decision + price) / 5.0f);
        double confidence = missing.isEmpty() ? 0.82 : Math.max(0.35, 0.76 - missing.size() * 0.09);
        String grade = score >= 80 ? "重点推进" : score >= 65 ? "优先培育" : score >= 45 ? "持续跟进" : "补充信息";
        List<Map<String, Object>> dimensions = List.of(
                dimension("demandFit", "需求匹配", demandFit),
                dimension("urgency", "时间紧迫", urgency),
                dimension("clarity", "需求明确", clarity),
                dimension("decision", "决策触达", decision),
                dimension("price", "价格接受", price));
        List<String> positiveSignals = new ArrayList<>();
        if (!serviceInterest.isBlank()) positiveSignals.add("意向业务已记录");
        if (!nextFollowDate.isBlank()) positiveSignals.add("已有明确跟进时间");
        if (!decisionRoles.isBlank()) positiveSignals.add("决策角色已有记录");
        if (!motive.isBlank()) positiveSignals.add("购买动机已有记录");
        List<String> riskSignals = missing.stream()
                .map(item -> item + "尚未确认")
                .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        if (text(customer.get("priceSensitivity")).contains("高")) riskSignals.add("价格敏感度较高");
        String assessmentConclusion = "综合评分" + score + "分，当前建议“" + grade + "”。"
                + (missing.isEmpty() ? "关键资料较完整，可围绕方案和下一节点推进。"
                : "评判置信度受" + String.join("、", missing) + "缺失影响。");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("score", score);
        result.put("grade", grade);
        result.put("dimensions", dimensions);
        result.put("assessmentConclusion", assessmentConclusion);
        result.put("positiveSignals", positiveSignals);
        result.put("riskSignals", riskSignals);
        result.put("evidenceGaps", missing);
        result.put("summary", "当前意向为" + (serviceInterest.isBlank() ? "待确认" : serviceInterest)
                + "，" + (missing.isEmpty() ? "关键资料较完整，可继续推进。" : "仍需补充" + String.join("、", missing) + "。"));
        result.put("lifecycleStage", text(customer.get("communicationStatus")));
        result.put("opportunityLevel", grade);
        result.put("confidence", confidence);
        result.put("demandMotives", split(motive.isBlank() ? serviceInterest : motive));
        result.put("decisionRoles", split(decisionRoles));
        result.put("blockers", missing);
        result.put("riskTags", missing.stream().map(item -> item + "待补").toList());
        result.put("dealJudgement", "当前画像依据仍以已录入档案和跟进记录为准，建议补齐关键信息后再判断成交概率。");
        result.put("nextAction", nextFollowDate.isBlank()
                ? "先约定下一次沟通时间，确认需求范围、预算、决策人和交付节点。"
                : "按" + nextFollowDate + "的跟进计划，确认需求范围、预算、决策人和交付节点。");
        result.put("riskChain", missing.isEmpty()
                ? "关键资料较完整，可准备针对性方案并推进下一节点。"
                : String.join("、", missing) + "缺失，可能造成方案、报价和成交周期判断偏差。");
        result.put("certPackage", serviceInterest.isBlank() ? "待确认业务方案" : serviceInterest);
        result.put("suggestedQuestions", List.of("本次业务最需要解决什么问题？", "计划何时完成？", "谁参与最终决策？", "预算范围如何安排？"));
        result.put("evidenceIds", snapshot.evidence().stream().map(row -> row.get("code")).toList());
        result.put("decisionPoint", Map.of(
                "primary", serviceInterest.isBlank() ? "需求澄清" : "需求匹配",
                "secondary", List.of(nextFollowDate.isBlank() ? "跟进计划" : "时间节点"),
                "watch", List.of("预算与决策链"),
                "reason", missing.isEmpty() ? "关键资料较完整，可进入方案推进。" : "先补齐关键信息再推进报价。"));
        result.put("source", "rule");
        result.put("status", status);
        result.put("model", "");
        result.put("promptVersion", PROMPT_VERSION);
        result.put("generatedAt", "");
        result.put("enabled", enabled && deepSeekClient.isEnabled(provider));
        result.put("evidence", snapshot.evidence());
        return result;
    }

    private Map<String, Object> normalizeAiProfile(Map<String, Object> ai, Map<String, Object> fallback) {
        Map<String, Object> result = new LinkedHashMap<>(fallback);
        for (String key : List.of("summary", "lifecycleStage", "opportunityLevel", "assessmentConclusion",
                "dealJudgement", "nextAction", "riskChain", "certPackage")) {
            String value = text(ai.get(key));
            if (!value.isBlank()) result.put(key, truncate(value, 1200));
        }
        for (String key : List.of("demandMotives", "decisionRoles", "blockers", "riskTags",
                "positiveSignals", "riskSignals", "evidenceGaps", "suggestedQuestions", "evidenceIds")) {
            List<String> values = stringList(ai.get(key));
            if (!values.isEmpty()) result.put(key, values.stream().limit(12).toList());
        }
        if (ai.get("decisionPoint") instanceof Map<?, ?>) result.put("decisionPoint", ai.get("decisionPoint"));
        double confidence = doubleValue(ai.get("confidence"), doubleValue(fallback.get("confidence"), 0.5));
        result.put("confidence", Math.max(0, Math.min(1, confidence)));
        return result;
    }

    private Long saveProfile(Long customerId, Snapshot snapshot, Map<String, Object> profile,
                             String source, String status, String model, String error,
                             Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_customer_ai_profile(customer_id,evidence_hash,source,status,model,prompt_version,
                  profile_json,error_message,created_by,created_by_name)
                values(?,?,?,?,?,?,?,?,?,?)
                """, customerId, snapshot.hash(), source, status, model, PROMPT_VERSION, toJson(profile),
                error, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        return jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
    }

    private void saveEvidence(Long profileId, List<Map<String, Object>> evidence) {
        for (Map<String, Object> item : evidence) {
            jdbcTemplate.update("""
                    insert into biz_customer_ai_evidence(profile_id,evidence_code,source_type,content)
                    values(?,?,?,?)
                    """, profileId, item.get("code"), item.get("source"), item.get("content"));
        }
    }

    private List<Map<String, Object>> loadEvidence(Long profileId) {
        if (profileId == null) return List.of();
        return jdbcTemplate.queryForList("""
                select evidence_code code, source_type source, content
                from biz_customer_ai_evidence where profile_id=? order by id
                """, profileId);
    }

    private void audit(Long customerId, String requestType, String status, String model, long latency,
                       int promptTokens, int completionTokens, int totalTokens, String error,
                       Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_customer_ai_audit(customer_id,request_type,status,provider,model,latency_ms,
                  prompt_tokens,completion_tokens,total_tokens,error_message,created_by)
                values(?,?,?,?,?,?,?,?,?,?,?)
                """, customerId, requestType, status, provider, model, latency, promptTokens,
                completionTokens, totalTokens, error, dataScopeService.currentUserId(user));
    }

    private void seedPermissions() {
        jdbcTemplate.update("""
                insert into sys_permission(perm_code,perm_name,perm_type,parent_code,path_pattern,sort_no,status)
                values
                ('customer-ai:generate','生成智能客户画像和话术','button','crm:view',
                 'POST:/api/crm/customer-ai/customers/**',106,'enabled'),
                ('customer-ai:feedback','提交智能画像反馈','button','crm:view',
                 'POST:/api/crm/customer-ai/feedback',107,'enabled')
                on duplicate key update perm_name=values(perm_name),parent_code=values(parent_code),
                  path_pattern=values(path_pattern),status='enabled'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code,perm_code)
                values
                ('system_admin','customer-ai:generate'),('system_admin','customer-ai:feedback'),
                ('super_admin','customer-ai:generate'),('super_admin','customer-ai:feedback'),
                ('operation_manager','customer-ai:generate'),('operation_manager','customer-ai:feedback'),
                ('sales_consultant','customer-ai:generate'),('sales_consultant','customer-ai:feedback')
                """);
    }

    private String profileSystemPrompt() {
        return """
                你是企业认证咨询业务的客户分析助手。输入是已经脱敏的客户事实和带编号证据。
                只能依据输入证据作出判断；信息不足时必须写“待确认”，禁止虚构客户身份、预算、价格、
                认证结果、成交概率或承诺。输出必须是一个 JSON 对象，不要输出 Markdown。
                JSON字段：summary,lifecycleStage,opportunityLevel,confidence,assessmentConclusion,
                demandMotives,decisionRoles,blockers,riskTags,positiveSignals,riskSignals,evidenceGaps,
                dealJudgement,nextAction,riskChain,certPackage,suggestedQuestions,evidenceIds,decisionPoint。
                confidence取0到1；数组字段必须为数组；decisionPoint包含primary、secondary数组、
                watch数组、reason。所有重要判断应在evidenceIds中列出依据编号。
                """;
    }

    private String talkTrackSystemPrompt() {
        return """
                你是企业认证咨询销售沟通助手。依据脱敏画像生成可直接使用的中文沟通话术。
                只输出JSON：{"script":"...","questions":["..."],"nextStep":"...","guardrails":["..."]}。
                script应包含开场、需求确认、回应和明确下一步，控制在120到350字。
                禁止虚构客户姓名、价格、优惠、资质、时限或认证通过承诺；证据不足时使用询问句。
                不要输出Markdown，不要提到AI、画像、证据编号或内部评分。
                """;
    }

    private Map<String, Object> externalProfile(Map<String, Object> profile) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (String key : List.of("score", "grade", "summary", "lifecycleStage", "opportunityLevel",
                "assessmentConclusion", "dimensions", "positiveSignals", "riskSignals", "evidenceGaps",
                "demandMotives", "decisionRoles", "blockers", "riskTags", "dealJudgement", "nextAction",
                "certPackage", "suggestedQuestions", "evidenceIds")) {
            if (profile.containsKey(key)) result.put(key, profile.get(key));
        }
        return result;
    }

    private Map<String, Object> externalCustomerFacts(Map<String, Object> customer) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (String key : List.of("region", "industry", "source", "serviceInterest", "customerMotive",
                "priceSensitivity", "needClarity", "timeUrgency", "decisionRoles", "demandScore",
                "demandLevel", "customerLevel", "communicationStatus", "status", "dealStatus",
                "nextFollowDate", "lastFollowAt", "createdAt", "updatedAt")) {
            result.put(key, customer.get(key));
        }
        result.put("hasContact", !text(customer.get("contactName")).isBlank());
        return result;
    }

    private String customerFact(Map<String, Object> customer) {
        return "行业=" + text(customer.get("industry")) + "；地区=" + text(customer.get("region"))
                + "；来源=" + text(customer.get("source")) + "；意向业务=" + text(customer.get("serviceInterest"))
                + "；购买动机=" + text(customer.get("customerMotive")) + "；价格敏感度="
                + text(customer.get("priceSensitivity")) + "；需求清晰度=" + text(customer.get("needClarity"))
                + "；时间紧迫度=" + text(customer.get("timeUrgency")) + "；决策角色="
                + sanitize(text(customer.get("decisionRoles")), customer) + "；下次跟进="
                + text(customer.get("nextFollowDate")) + "；最近跟进=" + text(customer.get("lastFollowAt"));
    }

    private String fallbackTalkTrack(Snapshot snapshot, String scene, String tone, String context) {
        String interest = text(snapshot.customer().get("serviceInterest"));
        String focus = switch (scene) {
            case "first" -> "当前认证需求和预期目标";
            case "clarify" -> "认证范围、使用场景和交付节点";
            case "budget" -> "预算范围和优先事项";
            case "material" -> "资料准备情况和缺失项";
            case "contract" -> "合同条款和下一步确认安排";
            case "silent" -> "近期安排是否有变化";
            case "lost" -> "此前暂缓原因和重新合作条件";
            default -> "报价后的疑问和下一步安排";
        };
        return "您好，结合贵司" + (interest.isBlank() ? "当前业务" : interest)
                + "需求，想和您确认" + focus + "。为了把方案做得更准确，方便说明目前最关注的时间、"
                + "预算和交付要求吗？我们可据此整理下一步安排，并约定一次明确的沟通时间。"
                + (context.isBlank() ? "" : "补充关注：" + context + "。")
                + (tone.isBlank() ? "" : "建议按" + tone + "的语气沟通。");
    }

    private Map<String, Object> evidence(int sequence, String source, String content) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("code", String.format("E%02d", sequence));
        item.put("source", source);
        item.put("content", truncate(content, 1800));
        return item;
    }

    private String sanitize(String value, Map<String, Object> customer) {
        String result = value == null ? "" : value;
        String customerName = text(customer.get("customerName"));
        String contactName = text(customer.get("contactName"));
        if (!customerName.isBlank()) result = result.replace(customerName, "客户企业");
        if (!contactName.isBlank()) result = result.replace(contactName, "联系人");
        result = result.replaceAll("(?<!\\d)1[3-9]\\d{9}(?!\\d)", "[手机号]");
        result = result.replaceAll("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}", "[邮箱]");
        result = result.replaceAll("(?<!\\d)\\d{7,}(?!\\d)", "[编号]");
        return result;
    }

    private Map<String, Object> parseJson(String value) {
        if (value == null || value.isBlank()) return new LinkedHashMap<>();
        try {
            return objectMapper.readValue(value, new TypeReference<>() {});
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    private String stripCodeFence(String value) {
        String result = value == null ? "" : value.trim();
        if (result.startsWith("```")) {
            int firstLine = result.indexOf('\n');
            int lastFence = result.lastIndexOf("```");
            if (firstLine >= 0 && lastFence > firstLine) result = result.substring(firstLine + 1, lastFence).trim();
        }
        return result;
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "{}";
        }
    }

    private String sha256(String value) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder result = new StringBuilder();
            for (byte item : bytes) result.append(String.format("%02x", item));
            return result.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Unable to hash customer snapshot", e);
        }
    }

    private String safeError(Exception e) {
        return truncate(e.getClass().getSimpleName() + ": " + text(e.getMessage()), 480);
    }

    private String allowed(String value, List<String> choices, String fallback) {
        return choices.contains(value) ? value : fallback;
    }

    private String truncate(String value, int max) {
        String result = value == null ? "" : value.trim();
        return result.length() <= max ? result : result.substring(0, max);
    }

    private String text(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private List<String> split(String value) {
        if (value == null || value.isBlank()) return List.of();
        return List.of(value.split("[、,，;；]")).stream().map(String::trim).filter(item -> !item.isBlank()).toList();
    }

    private List<String> stringList(Object value) {
        if (!(value instanceof List<?> list)) return List.of();
        return list.stream().map(this::text).filter(item -> !item.isBlank()).toList();
    }

    private Map<String, Object> dimension(String key, String label, int value) {
        return Map.of("key", key, "label", label, "value", clampScore(value));
    }

    private int clampScore(int value) {
        return Math.max(0, Math.min(100, value));
    }

    private int qualitativeScore(String value, int fallback) {
        if (value == null || value.isBlank()) return clampScore(fallback);
        String normalized = value.trim().toLowerCase();
        if (normalized.contains("不明确") || normalized.contains("不紧急") || normalized.contains("不急")
                || normalized.contains("低") || normalized.contains("模糊")) return 42;
        if (normalized.contains("高") || normalized.contains("紧急") || normalized.contains("明确")) return 84;
        if (normalized.contains("中") || normalized.contains("一般")) return 64;
        return 62;
    }

    private int priceAcceptanceScore(String value) {
        if (value == null || value.isBlank()) return 44;
        String normalized = value.trim().toLowerCase();
        if (normalized.contains("不敏感") || normalized.contains("低")) return 82;
        if (normalized.contains("高") || normalized.contains("敏感")) return 45;
        if (normalized.contains("中") || normalized.contains("一般")) return 64;
        return 60;
    }

    private int intValue(Object value, int fallback) {
        try { return value == null ? fallback : Integer.parseInt(String.valueOf(value)); }
        catch (Exception e) { return fallback; }
    }

    private double doubleValue(Object value, double fallback) {
        try { return value == null ? fallback : Double.parseDouble(String.valueOf(value)); }
        catch (Exception e) { return fallback; }
    }

    private Long longValue(Object value) {
        Long result = longOrNull(value);
        return result == null ? 0L : result;
    }

    private Long longOrNull(Object value) {
        if (value == null) return null;
        if (value instanceof Number number) return number.longValue();
        try { return Long.parseLong(String.valueOf(value)); }
        catch (Exception e) { return null; }
    }

    private record Snapshot(Map<String, Object> customer,
                            List<Map<String, Object>> evidence,
                            Map<String, Object> externalPayload,
                            String hash) {
    }
}
