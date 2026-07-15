package com.yidong.icoa.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.EnterpriseNameUniquenessService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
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
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/opportunities")
public class OpportunityController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;
    private final ObjectMapper objectMapper;
    private final EnterpriseNameUniquenessService enterpriseNameUniquenessService;

    public OpportunityController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService,
                                 AuthService authService, ObjectMapper objectMapper,
                                 EnterpriseNameUniquenessService enterpriseNameUniquenessService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
        this.objectMapper = objectMapper;
        this.enterpriseNameUniquenessService = enterpriseNameUniquenessService;
    }

    @PostConstruct
    public void ensureSchema() {
        ensureMigrationTable();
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
                  initial_quote decimal(12,2) default 0,
                  final_quote decimal(12,2) default 0,
                  certification_company varchar(200) default null,
                  certification_scope varchar(500) default null,
                  has_cnas varchar(32) default null,
                  initial_audit_quote decimal(12,2) default 0,
                  annual_audit_quote decimal(12,2) default 0,
                  confirmed_initial_audit_price decimal(12,2) default 0,
                  confirmed_annual_audit_price decimal(12,2) default 0,
                  purchase_company varchar(200) default null,
                  settlement_price decimal(12,2) default 0,
                  net_sales_amount decimal(12,2) default 0,
                  probability int default 0,
                  owner_name varchar(100) default null,
                  next_action varchar(1000) default null,
                  next_date date default null,
                  last_follow text default null,
                  business_date date default null,
                  archived tinyint not null default 0,
                  crm_customer_id bigint default null,
                  source_customer_pool varchar(32) default null,
                  origin_customer_snapshot_json text default null,
                  converted_project_id bigint default null,
                  converted_contract_id bigint default null,
                  attachments_json text default null,
                  result_status varchar(32) default '跟进中',
                  quote_records_json text default null,
                  contract_records_json text default null,
                  implementation_records_json text default null,
                  archive_date date default null,
                  archive_note varchar(1000) default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_opportunity", "crm_customer_id", "bigint default null");
        addColumn("biz_opportunity", "source_customer_pool", "varchar(32) default null");
        addColumn("biz_opportunity", "origin_customer_snapshot_json", "text default null");
        addColumn("biz_opportunity", "converted_project_id", "bigint default null");
        addColumn("biz_opportunity", "converted_contract_id", "bigint default null");
        addColumn("biz_opportunity", "initial_quote", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "final_quote", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "certification_company", "varchar(200) default null");
        addColumn("biz_opportunity", "certification_scope", "varchar(500) default null");
        addColumn("biz_opportunity", "has_cnas", "varchar(32) default null");
        addColumn("biz_opportunity", "initial_audit_quote", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "annual_audit_quote", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "confirmed_initial_audit_price", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "confirmed_annual_audit_price", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "purchase_company", "varchar(200) default null");
        addColumn("biz_opportunity", "settlement_price", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "net_sales_amount", "decimal(12,2) default 0");
        addColumn("biz_opportunity", "result_status", "varchar(32) default '跟进中'");
        addColumn("biz_opportunity", "quote_records_json", "text default null");
        addColumn("biz_opportunity", "contract_records_json", "text default null");
        addColumn("biz_opportunity", "implementation_records_json", "text default null");
        addColumn("biz_opportunity", "archive_date", "date default null");
        addColumn("biz_opportunity", "archive_note", "varchar(1000) default null");
        jdbcTemplate.execute("""
                create table if not exists biz_opportunity_follow_record (
                  id bigint primary key auto_increment,
                  opportunity_id bigint not null,
                  record_type varchar(32) not null,
                  follow_date date default null,
                  content text not null,
                  sort_no int default 0,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  deleted tinyint not null default 0,
                  deleted_by bigint default null,
                  deleted_by_name varchar(100) default null,
                  deleted_at datetime default null,
                  index idx_opp_follow_opportunity (opportunity_id),
                  index idx_opp_follow_type (record_type),
                  index idx_opp_follow_date (follow_date),
                  index idx_opp_follow_deleted (deleted)
                ) engine=InnoDB default charset=utf8mb4
                """);
        // 一次性数据迁移：仅在首次运行时执行
        runOnce("opp_result_status_migrate", () -> {
            jdbcTemplate.update("""
                    update biz_opportunity
                    set result_status=case
                      when stage='已赢单' then '成交'
                      when stage='已丢单' then '丢单'
                      else '跟进中'
                    end,
                    archived=case when stage in ('已赢单','已丢单') then 1 else archived end
                    where result_status is null or result_status='' or result_status not in ('成交','跟进中','丢单')
                    """);
            jdbcTemplate.update("update biz_opportunity set result_status='跟进中' where result_status='等待'");
        });
        runOnce("opp_quote_fields_migrate", () -> {
            jdbcTemplate.update("""
                    update biz_opportunity
                    set final_quote=case when ifnull(final_quote,0)=0 then ifnull(amount,0) else final_quote end,
                        initial_quote=case when ifnull(initial_quote,0)=0 then ifnull(amount,0) else initial_quote end,
                        certification_company=case when certification_company is null or certification_company='' then ifnull(purchase_company,'') else certification_company end,
                        certification_scope=case when certification_scope is null or certification_scope='' then ifnull(type,'') else certification_scope end,
                        has_cnas=case when has_cnas is null or has_cnas='' then 'CNAS' else has_cnas end,
                        initial_audit_quote=case when ifnull(initial_audit_quote,0)=0 then ifnull(initial_quote,0) else initial_audit_quote end,
                        confirmed_initial_audit_price=case when ifnull(confirmed_initial_audit_price,0)=0 then ifnull(final_quote,0) else confirmed_initial_audit_price end,
                        net_sales_amount=ifnull(final_quote,ifnull(amount,0))-ifnull(settlement_price,0)
                    where deleted=0
                    """);
        });
        runOnce("opp_remove_annual_amounts_20260609", () -> {
            jdbcTemplate.update("""
                    update biz_opportunity
                    set annual_audit_quote=0,
                        confirmed_annual_audit_price=0,
                        net_sales_amount=ifnull(confirmed_initial_audit_price,0)-ifnull(settlement_price,0)
                    where deleted=0
                    """);
        });
        jdbcTemplate.update("""
                update sys_permission
                set path_pattern='POST:/api/opportunities/**;PUT:/api/opportunities/**'
                where perm_code='opportunities:write'
                """);
        jdbcTemplate.update("""
                delete from sys_role_permission
                where role_code in ('sales_consultant','investment_consultant')
                  and perm_code='opportunities:delete'
                """);
    }

    private void ensureMigrationTable() {
        jdbcTemplate.execute("""
                create table if not exists sys_schema_version (
                  version varchar(128) primary key,
                  applied_at datetime not null default current_timestamp
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    private void runOnce(String version, Runnable migration) {
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from sys_schema_version where version=?", Integer.class, version);
        if (count != null && count > 0) return;
        migration.run();
        jdbcTemplate.update("insert ignore into sys_schema_version(version) values(?)", version);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       HttpServletRequest request) {
        String like = "%" + keyword + "%";
        Map<String, Object> cu = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(cu, "o", true);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, code, customer, contact, phone, type, title, source, stage, amount,
                       initial_quote initialQuote, final_quote finalQuote,
                       certification_company certificationCompany, certification_scope certificationScope,
                       has_cnas hasCnas, initial_audit_quote initialAuditQuote,
                       annual_audit_quote annualAuditQuote,
                       confirmed_initial_audit_price confirmedInitialAuditPrice,
                       confirmed_annual_audit_price confirmedAnnualAuditPrice,
                       purchase_company purchaseCompany,
                       settlement_price settlementPrice, net_sales_amount netSalesAmount, probability,
                       result_status resultStatus,
                       quote_records_json quoteRecordsJson, contract_records_json contractRecordsJson,
                       implementation_records_json implementationRecordsJson,
                       date_format(archive_date,'%%Y-%%m-%%d') archiveDate, archive_note archiveNote,
                       owner_name owner, next_action nextAction, next_date nextDate, last_follow lastFollow,
                       business_date createdAt, archived, attachments_json attachmentsJson,
                       crm_customer_id crmCustomerId, source_customer_pool sourceCustomerPool,
                       origin_customer_snapshot_json originCustomerSnapshotJson,
                       converted_project_id convertedProjectId, converted_contract_id convertedContractId,
                       created_by createdBy, created_by_name createdByName, created_at createdAtTime, updated_at updatedAt
                from biz_opportunity o
                where o.deleted=0 and %s
                  and (ifnull(o.code,'') like ? or ifnull(o.customer,'') like ?
                    or ifnull(o.contact,'') like ? or ifnull(o.phone,'') like ?
                    or ifnull(o.type,'') like ? or ifnull(o.title,'') like ?
                    or ifnull(o.owner_name,'') like ?)
                order by case when o.result_status='跟进中' then 0 else 1 end,
                         ifnull(o.archive_date, '2999-12-31') desc, o.updated_at desc
                limit 500
                """.formatted(scope), like, like, like, like, like, like, like);
        String uname = cu.isEmpty() ? "EMPTY" : (cu.get("username") + "/" + cu.get("id") + "/" + cu.get("real_name"));
        System.err.println("[ICOACOPP] user=" + uname + " scope=" + scope + " rows=" + rows.size());
        for (Map<String, Object> row : rows) {
            hydrateOpportunityFollowRecords(row);
            hydrateOriginCustomerSnapshot(row);
        }
        return ApiResponse.ok(rows);
    }

    @GetMapping("/options")
    public ApiResponse<List<Map<String, Object>>> options(@RequestParam(defaultValue = "") String keyword,
                                                          @RequestParam(required = false) Long selectedId,
                                                          @RequestParam(defaultValue = "30") int limit,
                                                          HttpServletRequest request) {
        String trimmed = keyword == null ? "" : keyword.trim();
        int safeLimit = Math.max(1, Math.min(limit, 50));
        if (trimmed.isBlank() && selectedId == null) return ApiResponse.ok(List.of());

        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "o", true);
        if (selectedId != null && trimmed.isBlank()) {
            return ApiResponse.ok(jdbcTemplate.queryForList("""
                    select o.id, o.code, o.customer, o.contact, o.type, o.title, o.stage,
                           o.owner_name owner, o.result_status resultStatus, o.archived,
                           o.confirmed_initial_audit_price confirmedInitialAuditPrice,
                           o.initial_audit_quote initialAuditQuote, o.final_quote finalQuote, o.amount
                    from biz_opportunity o
                    where o.id=? and o.deleted=0 and %s
                    limit 1
                    """.formatted(scope), selectedId));
        }

        String like = "%" + trimmed + "%";
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select o.id, o.code, o.customer, o.contact, o.type, o.title, o.stage,
                       o.owner_name owner, o.result_status resultStatus, o.archived,
                       o.confirmed_initial_audit_price confirmedInitialAuditPrice,
                       o.initial_audit_quote initialAuditQuote, o.final_quote finalQuote, o.amount
                from biz_opportunity o
                where o.deleted=0 and %s
                  and (ifnull(o.code,'') like ? or ifnull(o.customer,'') like ?
                    or ifnull(o.contact,'') like ? or ifnull(o.phone,'') like ?
                    or ifnull(o.type,'') like ? or ifnull(o.title,'') like ?
                    or ifnull(o.owner_name,'') like ?)
                order by case when o.result_status='跟进中' then 0 else 1 end, o.updated_at desc
                limit %d
                """.formatted(scope, safeLimit), like, like, like, like, like, like, like));
    }

    @PostMapping
    @Transactional
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String code = val(p, "code", "").isBlank() ? nextCode() : val(p, "code", "");
        String resultStatus = resultStatus(p);
        boolean archived = !"跟进中".equals(resultStatus);
        double initialAuditQuote = doubleValue(p.get("initialAuditQuote"));
        double confirmedInitialAuditPrice = doubleValue(p.get("confirmedInitialAuditPrice"));
        double finalQuote = confirmedInitialAuditPrice > 0 ? confirmedInitialAuditPrice : doubleValue(p.get("finalQuote"));
        double settlementPrice = doubleValue(p.get("settlementPrice"));
        double netSalesAmount = finalQuote - settlementPrice;
        Long crmCustomerId = longOrNull(p.get("crmCustomerId"));
        enterpriseNameUniquenessService.assertUnique(required(p, "customer"), null,
                new EnterpriseNameUniquenessService.Ref("crm_customer", crmCustomerId));
        String originCustomerSnapshotJson = originCustomerSnapshotJson(crmCustomerId, null);
        jdbcTemplate.update("""
                insert into biz_opportunity(
                  code,customer,contact,phone,type,title,source,stage,amount,probability,owner_name,
                  initial_quote,final_quote,certification_company,certification_scope,has_cnas,
                  initial_audit_quote,annual_audit_quote,confirmed_initial_audit_price,
                  confirmed_annual_audit_price,purchase_company,settlement_price,net_sales_amount,
                  next_action,next_date,last_follow,business_date,archived,crm_customer_id,source_customer_pool,
                  origin_customer_snapshot_json,converted_project_id,converted_contract_id,
                  attachments_json,created_by,created_by_name,
                  result_status,quote_records_json,contract_records_json,implementation_records_json,
                  archive_date,archive_note)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, code, required(p, "customer"), val(p, "contact", ""), val(p, "phone", ""),
                val(p, "type", "其他"), required(p, "title"), val(p, "source", ""), legacyStage(resultStatus),
                finalQuote > 0 ? finalQuote : doubleValue(p.get("amount")), 0, dataScopeService.currentRealName(user),
                initialAuditQuote > 0 ? initialAuditQuote : doubleValue(p.get("initialQuote")), finalQuote,
                val(p, "certificationCompany", val(p, "purchaseCompany", "")),
                val(p, "certificationScope", val(p, "type", "")), val(p, "hasCnas", ""),
                initialAuditQuote, 0, confirmedInitialAuditPrice, 0,
                val(p, "purchaseCompany", val(p, "certificationCompany", "")),
                settlementPrice, netSalesAmount, "", null, "",
                dateOrToday(p.get("createdAt")), archived, crmCustomerId,
                val(p, "sourceCustomerPool", ""), originCustomerSnapshotJson, longOrNull(p.get("convertedProjectId")),
                longOrNull(p.get("convertedContractId")), json(p.get("attachments")),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user), resultStatus,
                recordsJson(p.get("quoteRecords")), recordsJson(p.get("contractRecords")),
                recordsJson(p.get("implementationRecords")), archived ? dateOrToday(p.get("archiveDate")) : null,
                archived ? val(p, "archiveNote", "") : "");
        Long id = jdbcTemplate.queryForObject("select id from biz_opportunity where code=?", Long.class, code);
        replaceOpportunityFollowRecords(id, p, user);
        syncCustomerStatus(crmCustomerId, resultStatus);
        return ApiResponse.ok(Map.of("id", id, "code", code));
    }

    @PutMapping("/{id}")
    @Transactional
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p,
                                      HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "", true);
        // 读取现有记录，避免未传字段被空值覆盖
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_opportunity where id=? and deleted=0 and " + scope, id);
        String resultStatus = p.containsKey("resultStatus") ? resultStatus(p) : str(existing, "result_status");
        boolean archived = !"跟进中".equals(resultStatus);
        double initialAuditQuote = p.containsKey("initialAuditQuote") ? doubleValue(p.get("initialAuditQuote")) : doubleValue(existing.get("initial_audit_quote"));
        double confirmedInitialAuditPrice = p.containsKey("confirmedInitialAuditPrice") ? doubleValue(p.get("confirmedInitialAuditPrice")) : doubleValue(existing.get("confirmed_initial_audit_price"));
        double finalQuote = confirmedInitialAuditPrice > 0 ? confirmedInitialAuditPrice
                : (p.containsKey("finalQuote") ? doubleValue(p.get("finalQuote")) : doubleValue(existing.get("final_quote")));
        double settlementPrice = p.containsKey("settlementPrice") ? doubleValue(p.get("settlementPrice")) : doubleValue(existing.get("settlement_price"));
        double netSalesAmount = finalQuote - settlementPrice;
        String owner = isConsultant(user) ? dataScopeService.currentRealName(user)
                : (p.containsKey("owner") ? val(p, "owner", "") : str(existing, "owner_name"));
        // 保留现有跟进信息，仅当请求显式传入时才更新
        Object nextAction = p.containsKey("nextAction") ? val(p, "nextAction", "") : existing.get("next_action");
        Object nextDate = p.containsKey("nextDate") ? emptyToNull(p.get("nextDate")) : existing.get("next_date");
        Object lastFollow = p.containsKey("lastFollow") ? val(p, "lastFollow", "") : existing.get("last_follow");
        Object businessDate = p.containsKey("createdAt") ? dateOrToday(p.get("createdAt")) : existing.get("business_date");
        Object amountObj = p.containsKey("amount") ? (finalQuote > 0 ? finalQuote : doubleValue(p.get("amount"))) : existing.get("amount");
        Object probabilityObj = p.containsKey("probability") ? intOrNull(p.get("probability")) : existing.get("probability");
        Object attachmentsObj = p.containsKey("attachments") ? json(p.get("attachments")) : existing.get("attachments_json");
        Object crmCustomerIdObj = p.containsKey("crmCustomerId") ? longOrNull(p.get("crmCustomerId")) : existing.get("crm_customer_id");
        Long crmCustomerId = longOrNull(crmCustomerIdObj);
        Long convertedContractId = longOrNull(existing.get("converted_contract_id"));
        enterpriseNameUniquenessService.assertUnique(requiredOr(p, "customer", str(existing, "customer")),
                new EnterpriseNameUniquenessService.Ref("biz_opportunity", id),
                new EnterpriseNameUniquenessService.Ref("crm_customer", crmCustomerId),
                new EnterpriseNameUniquenessService.Ref("biz_contract", convertedContractId));
        String originCustomerSnapshotJson = originCustomerSnapshotJson(crmCustomerId, existing.get("origin_customer_snapshot_json"));
        int updated = jdbcTemplate.update("""
                update biz_opportunity set code=?,customer=?,contact=?,phone=?,type=?,title=?,source=?,stage=?,
                  amount=?,probability=?,owner_name=?,next_action=?,next_date=?,last_follow=?,business_date=?,
                  initial_quote=?,final_quote=?,certification_company=?,certification_scope=?,has_cnas=?,
                  initial_audit_quote=?,annual_audit_quote=?,confirmed_initial_audit_price=?,
                  confirmed_annual_audit_price=?,purchase_company=?,settlement_price=?,net_sales_amount=?,
                  archived=?,crm_customer_id=?,source_customer_pool=?,converted_project_id=?,converted_contract_id=?,
                  origin_customer_snapshot_json=?,attachments_json=?,result_status=?,quote_records_json=?,contract_records_json=?,
                  implementation_records_json=?,archive_date=?,archive_note=?
                where id=? and deleted=0 and %s
                """.formatted(scope), val(p, "code", str(existing, "code")), requiredOr(p, "customer", str(existing, "customer")),
                val(p, "contact", str(existing, "contact")), val(p, "phone", str(existing, "phone")), val(p, "type", str(existing, "type")),
                requiredOr(p, "title", str(existing, "title")), val(p, "source", str(existing, "source")), legacyStage(resultStatus),
                amountObj, probabilityObj, owner, nextAction, nextDate, lastFollow, businessDate,
                initialAuditQuote > 0 ? initialAuditQuote : doubleValue(p.get("initialQuote")), finalQuote,
                val(p, "certificationCompany", str(existing, "certification_company")),
                val(p, "certificationScope", str(existing, "certification_scope")),
                val(p, "hasCnas", str(existing, "has_cnas")),
                initialAuditQuote, 0, confirmedInitialAuditPrice, 0,
                val(p, "purchaseCompany", str(existing, "purchase_company")), settlementPrice, netSalesAmount,
                archived, crmCustomerId,
                val(p, "sourceCustomerPool", str(existing, "source_customer_pool")),
                longOrNull(p.get("convertedProjectId")),
                longOrNull(p.get("convertedContractId")), originCustomerSnapshotJson, attachmentsObj, resultStatus,
                p.containsKey("quoteRecords") ? recordsJson(p.get("quoteRecords")) : existing.get("quote_records_json"),
                p.containsKey("contractRecords") ? recordsJson(p.get("contractRecords")) : existing.get("contract_records_json"),
                p.containsKey("implementationRecords") ? recordsJson(p.get("implementationRecords")) : existing.get("implementation_records_json"),
                archived ? dateOrToday(p.get("archiveDate")) : existing.get("archive_date"),
                archived ? val(p, "archiveNote", str(existing, "archive_note")) : existing.get("archive_note"), id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        replaceOpportunityFollowRecords(id, p, user);
        syncCustomerStatus(crmCustomerId, resultStatus);
        return ApiResponse.ok(Map.of("id", id));
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    private String requiredOr(Map<String, Object> p, String key, String fallback) {
        String value = val(p, key, fallback);
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private Object emptyToNull(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object intOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Integer.parseInt(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    @PostMapping("/{id}/archive")
    public ApiResponse<Object> archive(@PathVariable Long id, @RequestBody Map<String, Object> p,
                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String status = resultStatus(p);
        if ("跟进中".equals(status)) return ApiResponse.badRequest("归档结果必须为成交或丢单");
        String scope = dataScopeService.scopeCondition(user, "", true);
        int updated = jdbcTemplate.update("""
                update biz_opportunity
                set result_status=?,stage=?,archived=1,archive_date=?,archive_note=?
                where id=? and deleted=0 and %s
                """.formatted(scope), status, legacyStage(status), dateOrToday(p.get("archiveDate")),
                required(p, "archiveNote"), id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        Long customerId = jdbcTemplate.queryForObject(
                "select crm_customer_id from biz_opportunity where id=?", Long.class, id);
        syncCustomerStatus(customerId, status);
        return ApiResponse.ok(Map.of("id", id, "resultStatus", status));
    }

    @PostMapping("/{id}/return-to-public")
    public ApiResponse<Object> returnToPublic(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "o", true);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select o.crm_customer_id customerId,o.result_status resultStatus
                from biz_opportunity o where o.id=? and o.deleted=0 and %s
                """.formatted(scope), id);
        if (rows.isEmpty()) return ApiResponse.forbidden("record not found or forbidden");
        Map<String, Object> row = rows.get(0);
        if (!"丢单".equals(String.valueOf(row.get("resultStatus")))) {
            return ApiResponse.badRequest("仅丢单归档商机可转公海客户池");
        }
        Object customerId = row.get("customerId");
        if (customerId == null) return ApiResponse.badRequest("商机未关联客户档案");
        int updated = jdbcTemplate.update("""
                update crm_customer
                set pool_type='public',owner_id=null,owner_name='',status='丢单转公海',pinned=0,
                    public_source_owner_id=last_private_owner_id,
                    public_source_owner_name=last_private_owner_name,
                    public_source_at=now(),release_reason='商机丢单转公海'
                where id=? and deleted=0 and (owner_id=? or ?)
                """, customerId, dataScopeService.currentUserId(user), dataScopeService.canViewAll(user));
        if (updated == 0) return ApiResponse.forbidden("customer not found or forbidden");
        return ApiResponse.ok(Map.of("id", id, "customerId", customerId));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (isConsultant(user)) return ApiResponse.forbidden("销售顾问不允许删除商机");
        String scope = dataScopeService.scopeCondition(user, "", true);
        int updated = jdbcTemplate.update(
                "update biz_opportunity set deleted=1 where id=? and deleted=0 and " + scope, id);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(null);
    }

    @GetMapping("/{id}/follow-records")
    public ApiResponse<List<Map<String, Object>>> followRecords(@PathVariable Long id,
                                                                @RequestParam(defaultValue = "false") boolean includeDeleted,
                                                                HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "o", true);
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from biz_opportunity o where o.id=? and o.deleted=0 and " + scope,
                Integer.class, id);
        if (count == null || count == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(loadOpportunityFollowRecords(id, includeDeleted));
    }

    private void hydrateOpportunityFollowRecords(Map<String, Object> row) {
        Long opportunityId = longOrNull(row.get("id"));
        if (opportunityId == null) return;
        List<Map<String, Object>> records = loadOpportunityFollowRecords(opportunityId, false);
        if (records.isEmpty()) {
            migrateLegacyFollowRecords(row);
            records = loadOpportunityFollowRecords(opportunityId, false);
        }
        row.put("quoteRecords", recordsByType(records, "quote"));
        row.put("contractRecords", recordsByType(records, "contract"));
        row.put("implementationRecords", recordsByType(records, "implementation"));
    }

    private List<Map<String, Object>> loadOpportunityFollowRecords(Long opportunityId, boolean includeDeleted) {
        String deletedFilter = includeDeleted ? "" : " and deleted=0";
        return jdbcTemplate.queryForList("""
                select id, opportunity_id opportunityId, record_type recordType,
                       date_format(follow_date, '%%Y-%%m-%%d') date,
                       content record, sort_no sortNo,
                       created_by createdBy, created_by_name createdByName,
                       date_format(created_at, '%%Y-%%m-%%d %%H:%%i') createdAt,
                       deleted, deleted_by deletedBy, deleted_by_name deletedByName,
                       date_format(deleted_at, '%%Y-%%m-%%d %%H:%%i') deletedAt
                from biz_opportunity_follow_record
                where opportunity_id=? %s
                order by sort_no, follow_date, id
                """.formatted(deletedFilter), opportunityId);
    }

    private List<Map<String, Object>> recordsByType(List<Map<String, Object>> records, String type) {
        return records.stream()
                .filter(row -> type.equals(String.valueOf(row.get("recordType"))))
                .map(row -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", row.get("id"));
                    item.put("date", row.get("date"));
                    item.put("record", row.get("record"));
                    item.put("createdByName", row.get("createdByName"));
                    item.put("createdAt", row.get("createdAt"));
                    return item;
                })
                .toList();
    }

    private void migrateLegacyFollowRecords(Map<String, Object> row) {
        Long opportunityId = longOrNull(row.get("id"));
        if (opportunityId == null) return;
        Long createdBy = longOrNull(row.get("createdBy"));
        String createdByName = str(row, "createdByName");
        int inserted = 0;
        inserted += insertOpportunityFollowRecords(opportunityId, "quote", row.get("quoteRecordsJson"), createdBy, createdByName);
        inserted += insertOpportunityFollowRecords(opportunityId, "contract", row.get("contractRecordsJson"), createdBy, createdByName);
        inserted += insertOpportunityFollowRecords(opportunityId, "implementation", row.get("implementationRecordsJson"), createdBy, createdByName);
        if (inserted > 0) {
            jdbcTemplate.update("""
                    update biz_opportunity
                    set quote_records_json=null, contract_records_json=null, implementation_records_json=null
                    where id=?
                    """, opportunityId);
        }
    }

    private void replaceOpportunityFollowRecords(Long opportunityId, Map<String, Object> p, Map<String, Object> user) {
        if (opportunityId == null || !(p.containsKey("quoteRecords") || p.containsKey("contractRecords") || p.containsKey("implementationRecords"))) {
            return;
        }
        jdbcTemplate.update("""
                update biz_opportunity_follow_record
                set deleted=1, deleted_by=?, deleted_by_name=?, deleted_at=now()
                where opportunity_id=? and deleted=0
                """, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user), opportunityId);
        insertOpportunityFollowRecords(opportunityId, "quote", p.get("quoteRecords"),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        insertOpportunityFollowRecords(opportunityId, "contract", p.get("contractRecords"),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        insertOpportunityFollowRecords(opportunityId, "implementation", p.get("implementationRecords"),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
    }

    private int insertOpportunityFollowRecords(Long opportunityId, String type, Object value, Long createdBy, String createdByName) {
        List<Map<String, Object>> records = normalizeFollowRecords(value);
        int sortNo = 0;
        int inserted = 0;
        for (Map<String, Object> record : records) {
            String content = val(record, "record", val(record, "content", "")).trim();
            if (content.isBlank()) continue;
            sortNo++;
            jdbcTemplate.update("""
                    insert into biz_opportunity_follow_record(opportunity_id,record_type,follow_date,content,sort_no,created_by,created_by_name)
                    values(?,?,?,?,?,?,?)
                    """, opportunityId, type, emptyToNull(record.get("date")), content, sortNo, createdBy, createdByName);
            inserted++;
        }
        return inserted;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> normalizeFollowRecords(Object value) {
        Object raw = value;
        if (raw instanceof String text) {
            if (text.isBlank()) return List.of();
            try {
                raw = objectMapper.readValue(text, Object.class);
            } catch (Exception ignored) {
                return List.of();
            }
        }
        if (!(raw instanceof Collection<?> collection)) return List.of();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Object item : collection) {
            if (item instanceof Map<?, ?> map) {
                rows.add((Map<String, Object>) map);
            }
        }
        return rows;
    }

    private String nextCode() {
        String prefix = "SJ-" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMM")) + "-";
        String maxCode = jdbcTemplate.queryForObject(
                "select max(code) from biz_opportunity where code like ?", String.class, prefix + "%");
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

    private String json(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? List.of() : value);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }

    private String recordsJson(Object value) {
        return value instanceof List<?> ? json(value) : "[]";
    }

    private void hydrateOriginCustomerSnapshot(Map<String, Object> row) {
        Object raw = row.get("originCustomerSnapshotJson");
        Map<String, Object> snapshot = parseJsonMap(raw);
        if (snapshot == null || snapshot.isEmpty()) {
            Long crmCustomerId = longOrNull(row.get("crmCustomerId"));
            snapshot = loadOriginCustomerSnapshot(crmCustomerId);
            if (snapshot != null && !snapshot.isEmpty()) {
                String snapshotJson = json(snapshot);
                row.put("originCustomerSnapshotJson", snapshotJson);
                jdbcTemplate.update("""
                        update biz_opportunity
                        set origin_customer_snapshot_json=?
                        where id=? and (origin_customer_snapshot_json is null or origin_customer_snapshot_json='')
                        """, snapshotJson, row.get("id"));
            }
        }
        row.put("originCustomerSnapshot", snapshot == null ? null : snapshot);
    }

    private String originCustomerSnapshotJson(Long customerId, Object fallback) {
        Map<String, Object> snapshot = loadOriginCustomerSnapshot(customerId);
        if (snapshot != null && !snapshot.isEmpty()) return json(snapshot);
        String fallbackText = fallback == null ? "" : String.valueOf(fallback);
        return fallbackText.isBlank() ? null : fallbackText;
    }

    private Map<String, Object> loadOriginCustomerSnapshot(Long customerId) {
        if (customerId == null) return null;
        List<Map<String, Object>> customers = jdbcTemplate.queryForList("""
                select id, customer_code customerCode, customer_name customerName, credit_code creditCode,
                       contact_name contactName, contact_phone contactPhone, wechat, region, industry, source,
                       service_interest serviceInterest, tags, customer_level customerLevel,
                       communication_status communicationStatus, status, deal_status dealStatus,
                       pool_type poolType, owner_id ownerId, owner_name ownerName,
                       created_by createdBy, created_by_name createdByName,
                       date_format(private_started_at,'%Y-%m-%d %H:%i') privateStartedAt,
                       last_private_owner_id lastPrivateOwnerId, last_private_owner_name lastPrivateOwnerName,
                       public_source_owner_id publicSourceOwnerId, public_source_owner_name publicSourceOwnerName,
                       date_format(public_source_at,'%Y-%m-%d %H:%i') publicSourceAt,
                       release_reason releaseReason, date_format(protected_until,'%Y-%m-%d') protectedUntil,
                       protected_reason protectedReason, date_format(next_follow_date,'%Y-%m-%d') nextFollowDate,
                       date_format(release_at,'%Y-%m-%d') releaseAt,
                       date_format(last_follow_at,'%Y-%m-%d %H:%i') lastFollowAt,
                       pinned, marker_color markerColor, remark,
                       date_format(created_at,'%Y-%m-%d %H:%i') createdAt,
                       date_format(updated_at,'%Y-%m-%d %H:%i') updatedAt
                from crm_customer
                where id=? and deleted=0
                """, customerId);
        if (customers.isEmpty()) return null;
        Map<String, Object> snapshot = new LinkedHashMap<>(customers.get(0));
        List<Map<String, Object>> records = jdbcTemplate.queryForList("""
                select id, customer_id customerId, communication_no communicationNo,
                       date_format(communication_time,'%Y-%m-%d %H:%i') communicationTime,
                       communication_method communicationMethod, content,
                       operator_id operatorId, operator_name operatorName,
                       date_format(created_at,'%Y-%m-%d %H:%i') createdAt,
                       date_format(updated_at,'%Y-%m-%d %H:%i') updatedAt
                from crm_customer_communication_record
                where customer_id=? and deleted=0
                order by ifnull(communication_no, 99), communication_time, id
                """, customerId);
        for (Map<String, Object> record : records) {
            record.put("supplements", jdbcTemplate.queryForList("""
                    select id, content, created_by createdBy, created_by_name createdByName,
                           date_format(created_at,'%Y-%m-%d %H:%i') createdAt
                    from crm_customer_communication_supplement
                    where communication_record_id=?
                    order by id
                    """, record.get("id")));
        }
        snapshot.put("communicationRecords", records);
        snapshot.put("snapshotAt", java.time.LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")));
        return snapshot;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonMap(Object raw) {
        if (raw == null || String.valueOf(raw).isBlank()) return null;
        try {
            Object parsed = objectMapper.readValue(String.valueOf(raw), Object.class);
            return parsed instanceof Map<?, ?> map ? (Map<String, Object>) map : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    private String resultStatus(Map<String, Object> p) {
        String status = val(p, "resultStatus", "跟进中");
        if ("等待".equals(status)) status = "跟进中";
        if (!List.of("成交", "跟进中", "丢单").contains(status)) {
            throw new IllegalArgumentException("商机结果无效");
        }
        return status;
    }

    private String legacyStage(String resultStatus) {
        return switch (resultStatus) {
            case "成交" -> "已赢单";
            case "丢单" -> "已丢单";
            default -> "跟进中";
        };
    }

    private boolean isConsultant(Map<String, Object> user) {
        return authService.hasRole(user, "sales_consultant")
                || authService.hasRole(user, "investment_consultant");
    }

    private void syncCustomerStatus(Object customerId, String resultStatus) {
        if (customerId == null) return;
        String status = switch (resultStatus) {
            case "成交" -> "已成交";
            case "丢单" -> "暂不合作";
            default -> "已转商机";
        };
        jdbcTemplate.update("""
                update crm_customer set status=?,last_follow_at=now(),release_at=null,pinned=0
                where id=? and deleted=0
                """, status, customerId);
    }

    private String required(Map<String, Object> p, String key) {
        String value = val(p, key, "");
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private String val(Map<String, Object> p, String key, Object def) {
        Object value = p.get(key);
        return value == null || String.valueOf(value).isBlank()
                ? String.valueOf(def == null ? "" : def) : String.valueOf(value);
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

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private void addColumn(String table, String column, String definition) {
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema=database() and table_name=? and column_name=?
                """, Integer.class, table, column);
        if (exists == null || exists == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }
}
