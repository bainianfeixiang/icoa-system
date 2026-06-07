package com.yidong.icoa.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/opportunities")
public class OpportunityController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final ObjectMapper objectMapper;

    public OpportunityController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_opportunity (
                  id bigint primary key auto_increment,
                  code varchar(64) not null unique,
                  customer varchar(200) not null,
                  contact varchar(100) default null,
                  phone varchar(100) default null,
                  type varchar(64) default null,
                  title varchar(200) not null,
                  source varchar(100) default null,
                  stage varchar(64) default null,
                  amount decimal(12,2) default 0,
                  probability int default 0,
                  owner_name varchar(100) default null,
                  next_action varchar(1000) default null,
                  next_date date default null,
                  last_follow text default null,
                  business_date date default null,
                  archived tinyint not null default 0,
                  crm_customer_id bigint default null,
                  source_customer_pool varchar(32) default null,
                  converted_project_id bigint default null,
                  converted_contract_id bigint default null,
                  attachments_json text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_opportunity_code (code),
                  index idx_opportunity_customer (customer),
                  index idx_opportunity_stage (stage),
                  index idx_opportunity_owner (owner_name),
                  index idx_opportunity_next_date (next_date),
                  index idx_opportunity_archived (archived),
                  index idx_opportunity_customer_ref (crm_customer_id),
                  index idx_opportunity_project_ref (converted_project_id),
                  index idx_opportunity_contract_ref (converted_contract_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_opportunity", "crm_customer_id", "bigint default null");
        addColumn("biz_opportunity", "source_customer_pool", "varchar(32) default null");
        addColumn("biz_opportunity", "converted_project_id", "bigint default null");
        addColumn("biz_opportunity", "converted_contract_id", "bigint default null");
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('opportunities:view','商机管理','menu',null,'GET:/api/opportunities/**',65,'enabled'),
                ('opportunities:write','商机维护','button','opportunities:view','POST:/api/opportunities/**;PUT:/api/opportunities/**;DELETE:/api/opportunities/**',66,'enabled')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'admin', perm_code from sys_permission where perm_code in ('opportunities:view','opportunities:write')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('operator','opportunities:view'),('operator','opportunities:write'),
                ('ops_manager','opportunities:view'),('ops_manager','opportunities:write'),
                ('ops_staff','opportunities:view'),('ops_staff','opportunities:write'),
                ('viewer','opportunities:view')
                """);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "o", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, code, customer, contact, phone, type, title, source, stage, amount, probability,
                       owner_name owner, next_action nextAction, next_date nextDate, last_follow lastFollow,
                       business_date createdAt, archived, attachments_json attachmentsJson,
                       crm_customer_id crmCustomerId, source_customer_pool sourceCustomerPool,
                       converted_project_id convertedProjectId, converted_contract_id convertedContractId,
                       created_by createdBy, created_by_name createdByName, created_at createdAtTime, updated_at updatedAt
                from biz_opportunity o
                where o.deleted=0 and %s
                  and (ifnull(o.code,'') like ?
                    or ifnull(o.customer,'') like ?
                    or ifnull(o.contact,'') like ?
                    or ifnull(o.phone,'') like ?
                    or ifnull(o.type,'') like ?
                    or ifnull(o.title,'') like ?
                    or ifnull(o.owner_name,'') like ?)
                order by o.archived asc, ifnull(o.next_date, '2999-12-31') asc, o.updated_at desc
                limit 500
                """.formatted(scope), like, like, like, like, like, like, like));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String code = val(p, "code", "").isBlank() ? nextCode() : val(p, "code", "");
        jdbcTemplate.update("""
                insert into biz_opportunity(code, customer, contact, phone, type, title, source, stage, amount, probability,
                  owner_name, next_action, next_date, last_follow, business_date, archived, crm_customer_id,
                  source_customer_pool, converted_project_id, converted_contract_id, attachments_json, created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                code, required(p, "customer"), val(p, "contact", ""), val(p, "phone", ""), val(p, "type", "其他"),
                required(p, "title"), val(p, "source", ""), val(p, "stage", "线索"), doubleValue(p.get("amount")),
                intValue(p.get("probability")), val(p, "owner", dataScopeService.currentRealName(user)),
                val(p, "nextAction", ""), date(p.get("nextDate")), val(p, "lastFollow", ""),
                dateOrToday(p.get("createdAt")), bool(p.get("archived")), longOrNull(p.get("crmCustomerId")),
                val(p, "sourceCustomerPool", ""), longOrNull(p.get("convertedProjectId")), longOrNull(p.get("convertedContractId")),
                attachmentsJson(p.get("attachments")), dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_opportunity where code=?", Long.class, code);
        syncCustomerStatus(longOrNull(p.get("crmCustomerId")), val(p, "stage", "线索"));
        return ApiResponse.ok(Map.of("id", id, "code", code));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        int updated = jdbcTemplate.update("""
                update biz_opportunity set code=?, customer=?, contact=?, phone=?, type=?, title=?, source=?, stage=?,
                  amount=?, probability=?, owner_name=?, next_action=?, next_date=?, last_follow=?, business_date=?,
                  archived=?, crm_customer_id=?, source_customer_pool=?, converted_project_id=?, converted_contract_id=?,
                  attachments_json=?
                where id=? and deleted=0 and %s
                """.formatted(scope),
                val(p, "code", nextCode()), required(p, "customer"), val(p, "contact", ""), val(p, "phone", ""),
                val(p, "type", "其他"), required(p, "title"), val(p, "source", ""), val(p, "stage", "线索"),
                doubleValue(p.get("amount")), intValue(p.get("probability")), val(p, "owner", ""),
                val(p, "nextAction", ""), date(p.get("nextDate")), val(p, "lastFollow", ""),
                dateOrToday(p.get("createdAt")), bool(p.get("archived")), longOrNull(p.get("crmCustomerId")),
                val(p, "sourceCustomerPool", ""), longOrNull(p.get("convertedProjectId")), longOrNull(p.get("convertedContractId")),
                attachmentsJson(p.get("attachments")), id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        syncCustomerStatus(longOrNull(p.get("crmCustomerId")), val(p, "stage", "线索"));
        return ApiResponse.ok(Map.of("id", id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        int updated = jdbcTemplate.update("update biz_opportunity set deleted=1 where id=? and deleted=0 and " + scope, id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(null);
    }

    private String nextCode() {
        String prefix = "SJ-" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMM")) + "-";
        String maxCode = jdbcTemplate.queryForObject("select max(code) from biz_opportunity where code like ?", String.class, prefix + "%");
        int next = 1;
        if (maxCode != null && maxCode.startsWith(prefix)) {
            try {
                next = Integer.parseInt(maxCode.substring(prefix.length())) + 1;
            } catch (Exception ignored) {
                next = 1;
            }
        }
        return prefix + String.format("%03d", next);
    }

    private String attachmentsJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? List.of() : value);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private String required(Map<String, Object> p, String key) {
        String value = val(p, key, "");
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private String val(Map<String, Object> p, String key, Object def) {
        Object value = p.get(key);
        return value == null || String.valueOf(value).isBlank() ? String.valueOf(def == null ? "" : def) : String.valueOf(value);
    }

    private Object date(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object dateOrToday(Object value) {
        return value == null || String.valueOf(value).isBlank() ? LocalDate.now().toString() : value;
    }

    private double doubleValue(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return 0;
        try {
            return Double.parseDouble(String.valueOf(value).replace(",", "").trim());
        } catch (Exception ignored) {
            return 0;
        }
    }

    private int intValue(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return 0;
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return 0;
        }
    }

    private boolean bool(Object value) {
        if (value instanceof Boolean bool) return bool;
        if (value instanceof Number number) return number.intValue() != 0;
        return "true".equalsIgnoreCase(String.valueOf(value)) || "1".equals(String.valueOf(value));
    }

    private Object longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private void syncCustomerStatus(Object customerId, String stage) {
        if (customerId == null) return;
        String status = switch (stage == null ? "" : stage) {
            case "需求确认" -> "有需求";
            case "方案报价" -> "已报价";
            case "合同谈判" -> "合同谈判";
            case "已赢单" -> "已成交";
            case "已丢单" -> "暂不合作";
            default -> "跟进中";
        };
        jdbcTemplate.update("update crm_customer set status=?, last_follow_at=now() where id=? and deleted=0", status, customerId);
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
}
