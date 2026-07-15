package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/contracts")
public class ContractController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public ContractController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_contract (
                  id bigint primary key auto_increment,
                  contract_no varchar(64) not null unique,
                  contract_name varchar(200) not null,
                  contract_type varchar(64) default null,
                  customer_name varchar(200) default null,
                  client_company varchar(200) default null,
                  contact_name varchar(100) default null,
                  contact_phone varchar(64) default null,
                  related_biz_type varchar(64) default null,
                  related_biz_no varchar(100) default null,
                  related_biz_name varchar(200) default null,
                  contract_amount decimal(12,2) default 0,
                  purchase_amount decimal(12,2) default 0,
                  payment_amount decimal(12,2) default 0,
                  unpaid_amount decimal(12,2) default 0,
                  invoice_amount decimal(12,2) default 0,
                  uninvoiced_amount decimal(12,2) default 0,
                  contract_status varchar(64) default null,
                  payment_status varchar(64) default null,
                  invoice_status varchar(64) default null,
                  sign_date date default null,
                  effective_date date default null,
                  expiry_date date default null,
                  next_payment_date date default null,
                  risk_note varchar(500) default null,
                  remark text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_business_file (
                  id bigint primary key auto_increment,
                  biz_type varchar(64) not null,
                  biz_id bigint not null,
                  file_category varchar(64) not null,
                  file_name varchar(255) not null,
                  file_type varchar(100) default null,
                  file_path varchar(500) not null,
                  file_url varchar(500) not null,
                  file_size bigint default 0,
                  uploaded_at datetime not null default current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_business_file_ref (biz_type, biz_id),
                  index idx_business_file_category (file_category)
                ) engine=InnoDB default charset=utf8mb4
                """);
        // 确保索引存在（兼容由其他 Controller 先创建的表）
        addIndexIfMissing("biz_business_file", "idx_business_file_ref", "biz_type", "biz_id");
        addIndexIfMissing("biz_business_file", "idx_business_file_category", "file_category");
        addColumn("biz_contract", "created_by", "bigint default null");
        addColumn("biz_contract", "created_by_name", "varchar(100) default null");
        addColumn("biz_contract", "source_opportunity_id", "bigint default null");
        addColumn("biz_contract", "company_id", "bigint default null");
        addColumn("biz_contract", "template_id", "bigint default null");
        addColumn("biz_contract", "template_version", "varchar(64) default null");
        addColumn("biz_contract", "contract_category", "varchar(64) default 'certification'");
        addColumn("biz_contract", "other_fee_items_json", "text default null");
        addAmountStageColumns("initial_audit");
        addAmountStageColumns("supervision_audit");
        addAmountStageColumns("recertification_audit");
        addColumn("biz_contract", "initial_certification_fee", "decimal(12,2) default 0");
        addColumn("biz_contract", "annual_supervision_fee", "decimal(12,2) default 0");
        addColumn("biz_contract", "enterprise_material_fee", "decimal(12,2) default 0");
        addColumn("biz_contract", "other_fee_name", "varchar(200) default null");
        addColumn("biz_contract", "other_fee_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", "initial_paid", "tinyint default 0");
        addColumn("biz_contract", "initial_payment_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", "annual_paid", "tinyint default 0");
        addColumn("biz_contract", "annual_payment_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", "material_paid", "tinyint default 0");
        addColumn("biz_contract", "material_payment_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", "other_paid", "tinyint default 0");
        addColumn("biz_contract", "other_payment_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", "contract_courier_no", "varchar(200) default null");
        addColumn("biz_contract", "basic_note", "text default null");
        addColumn("biz_contract", "contract_note", "text default null");
        addColumn("biz_contract", "process_note", "text default null");
        addColumn("biz_contract", "payment_note", "text default null");
        addColumn("biz_contract", "archive_note", "text default null");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       @RequestParam(defaultValue = "all") String period,
                                                       @RequestParam(required = false) Integer year,
                                                       @RequestParam(required = false) Integer quarter,
                                                       @RequestParam(required = false) Integer month,
                                                       HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "c", false);
        String periodFilter = contractPeriodCondition(normalizeSelection(period, year, quarter, month), "c");
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select c.*,
                       cp.company_name signing_company_name,
                       ct.template_name contract_template_name,
                       (select count(*) from biz_business_file f where f.biz_type='CONTRACT' and f.biz_id=c.id and f.deleted=0) file_count
                from biz_contract c
                left join biz_company_profile cp on cp.id=c.company_id and cp.deleted=0
                left join biz_contract_template ct on ct.id=c.template_id and ct.deleted=0
                where c.deleted=0 and %s and %s
                  and (ifnull(c.contract_no,'') like ?
                    or ifnull(c.contract_name,'') like ?
                    or ifnull(c.customer_name,'') like ?
                    or ifnull(c.client_company,'') like ?
                    or ifnull(c.related_biz_name,'') like ?)
                order by c.updated_at desc
                limit 500
                """.formatted(scope, periodFilter), like, like, like, like, like));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(@RequestParam(defaultValue = "all") String period,
                                                    @RequestParam(required = false) Integer year,
                                                    @RequestParam(required = false) Integer quarter,
                                                    @RequestParam(required = false) Integer month,
                                                    HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        String periodFilter = contractPeriodCondition(normalizeSelection(period, year, quarter, month), "");
        String filter = scope + " and " + periodFilter;
        Map<String, Object> data = new HashMap<>();
        data.put("total", count("select count(*) from biz_contract where deleted=0 and " + filter));
        data.put("contractTotal", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and " + filter));
        data.put("purchaseTotal", money("select ifnull(sum(purchase_amount),0) from biz_contract where deleted=0 and " + filter));
        data.put("netSalesTotal", money("select ifnull(sum(ifnull(contract_amount,0)-ifnull(purchase_amount,0)),0) from biz_contract where deleted=0 and " + filter));
        data.put("paymentTotal", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and " + filter));
        data.put("unpaidTotal", money("select ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) from biz_contract where deleted=0 and " + filter));
        data.put("invoiceTotal", money("select ifnull(sum(invoice_amount),0) from biz_contract where deleted=0 and " + filter));
        data.put("expiringSoon", count("select count(*) from biz_contract where deleted=0 and " + filter + " and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 60 day)"));
        return ApiResponse.ok(data);
    }

    @GetMapping("/{id}/files")
    public ApiResponse<List<Map<String, Object>>> files(@PathVariable Long id, HttpServletRequest request) {
        requireVisible(id, request);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, biz_type, biz_id, file_category, file_name, file_type, file_url, file_size, uploaded_at,
                       concat('/icoa/api/business-files/download/', id) download_url
                from biz_business_file
                where deleted=0 and biz_type='CONTRACT' and biz_id=?
                order by uploaded_at desc
                """, id));
    }

    @PostMapping("/{id}/files")
    public ApiResponse<Object> uploadFile(@PathVariable Long id,
                                          @RequestParam(defaultValue = "其他资料") String fileCategory,
                                          @RequestParam("file") MultipartFile file,
                                          HttpServletRequest request) throws Exception {
        requireVisible(id, request);
        Files.createDirectories(Path.of(uploadDir, "contracts"));
        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + originalName.replaceAll("[\\\\/]+", "_");
        Path target = Path.of(uploadDir, "contracts", safeName);
        file.transferTo(target);
        String url = "/icoa/uploads/contracts/" + safeName;
        jdbcTemplate.update("""
                insert into biz_business_file(biz_type, biz_id, file_category, file_name, file_type, file_path, file_url, file_size)
                values('CONTRACT',?,?,?,?,?,?,?)
                """, id, fileCategory, originalName, file.getContentType(), target.toString(), url, file.getSize());
        return ApiResponse.ok(Map.of("url", url));
    }

    @DeleteMapping("/files/{fileId}")
    public ApiResponse<Object> deleteFile(@PathVariable Long fileId, HttpServletRequest request) {
        Long contractId = jdbcTemplate.queryForObject("select biz_id from biz_business_file where id=? and biz_type='CONTRACT' and deleted=0", Long.class, fileId);
        if (contractId == null) return ApiResponse.ok(null);
        requireVisible(contractId, request);
        jdbcTemplate.update("update biz_business_file set deleted=1 where id=? and biz_type='CONTRACT' and deleted=0", fileId);
        return ApiResponse.ok(null);
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        validateSourceOpportunity(p.get("sourceOpportunityId"), null, request);
        String no = nextNo();
        Amounts amounts = amounts(p);
        jdbcTemplate.update("""
                insert into biz_contract(
                  contract_no, contract_name, contract_type, customer_name, client_company, contact_name, contact_phone,
                  related_biz_type, related_biz_no, related_biz_name, contract_amount, purchase_amount, payment_amount,
                  unpaid_amount, invoice_amount, uninvoiced_amount,
                  initial_audit_contract_amount, initial_audit_purchase_amount, initial_audit_payment_amount,
                  initial_audit_unpaid_amount, initial_audit_invoice_amount, initial_audit_uninvoiced_amount,
                  supervision_audit_contract_amount, supervision_audit_purchase_amount, supervision_audit_payment_amount,
                  supervision_audit_unpaid_amount, supervision_audit_invoice_amount, supervision_audit_uninvoiced_amount,
                  recertification_audit_contract_amount, recertification_audit_purchase_amount, recertification_audit_payment_amount,
                  recertification_audit_unpaid_amount, recertification_audit_invoice_amount, recertification_audit_uninvoiced_amount,
                  contract_status, payment_status, invoice_status,
                  sign_date, effective_date, expiry_date, next_payment_date, risk_note, remark, source_opportunity_id,
                  created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(p, "contractName", ""), val(p, "contractType", "其他项目"), val(p, "customerName", ""), val(p, "clientCompany", ""),
                val(p, "contactName", ""), val(p, "contactPhone", ""), val(p, "relatedBizType", ""), val(p, "relatedBizNo", ""), val(p, "relatedBizName", ""),
                amounts.contractAmount, amounts.purchaseAmount, amounts.paymentAmount, amounts.unpaidAmount, amounts.invoiceAmount, amounts.uninvoicedAmount,
                amounts.initialAudit.contractAmount, amounts.initialAudit.purchaseAmount, amounts.initialAudit.paymentAmount,
                amounts.initialAudit.unpaidAmount, amounts.initialAudit.invoiceAmount, amounts.initialAudit.uninvoicedAmount,
                amounts.supervisionAudit.contractAmount, amounts.supervisionAudit.purchaseAmount, amounts.supervisionAudit.paymentAmount,
                amounts.supervisionAudit.unpaidAmount, amounts.supervisionAudit.invoiceAmount, amounts.supervisionAudit.uninvoicedAmount,
                amounts.recertificationAudit.contractAmount, amounts.recertificationAudit.purchaseAmount, amounts.recertificationAudit.paymentAmount,
                amounts.recertificationAudit.unpaidAmount, amounts.recertificationAudit.invoiceAmount, amounts.recertificationAudit.uninvoicedAmount,
                val(p, "contractStatus", "草拟中"), paymentStatus(amounts.contractAmount, amounts.paymentAmount), invoiceStatus(amounts.contractAmount, amounts.invoiceAmount),
                emptyToNull(p.get("signDate")), emptyToNull(p.get("effectiveDate")), emptyToNull(p.get("expiryDate")), emptyToNull(p.get("nextPaymentDate")),
                val(p, "riskNote", ""), val(p, "remark", ""), longOrNull(p.get("sourceOpportunityId")),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_contract where contract_no=?", Long.class, no);
        updateNewContractFields(id, p);
        markOpportunityContract(p.get("sourceOpportunityId"), id);
        return ApiResponse.ok(Map.of("id", id, "contractNo", no));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        validateSourceOpportunity(p.get("sourceOpportunityId"), id, request);
        // 读取现有记录，保留未传入的阶段金额
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_contract where id=? and deleted=0 and " + scope, id);
        Amounts amounts = amountsWithExisting(p, existing);
        jdbcTemplate.update("""
                update biz_contract set
                  contract_name=?, contract_type=?, customer_name=?, client_company=?, contact_name=?, contact_phone=?,
                  related_biz_type=?, related_biz_no=?, related_biz_name=?, contract_amount=?, purchase_amount=?, payment_amount=?,
                  unpaid_amount=?, invoice_amount=?, uninvoiced_amount=?,
                  initial_audit_contract_amount=?, initial_audit_purchase_amount=?, initial_audit_payment_amount=?,
                  initial_audit_unpaid_amount=?, initial_audit_invoice_amount=?, initial_audit_uninvoiced_amount=?,
                  supervision_audit_contract_amount=?, supervision_audit_purchase_amount=?, supervision_audit_payment_amount=?,
                  supervision_audit_unpaid_amount=?, supervision_audit_invoice_amount=?, supervision_audit_uninvoiced_amount=?,
                  recertification_audit_contract_amount=?, recertification_audit_purchase_amount=?, recertification_audit_payment_amount=?,
                  recertification_audit_unpaid_amount=?, recertification_audit_invoice_amount=?, recertification_audit_uninvoiced_amount=?,
                  contract_status=?, payment_status=?, invoice_status=?,
                  sign_date=?, effective_date=?, expiry_date=?, next_payment_date=?, risk_note=?, remark=?, source_opportunity_id=?
                where id=? and %s
                """.formatted(scope),
                val(p, "contractName", str(existing, "contract_name")), val(p, "contractType", str(existing, "contract_type")),
                val(p, "customerName", str(existing, "customer_name")), val(p, "clientCompany", str(existing, "client_company")),
                val(p, "contactName", str(existing, "contact_name")), val(p, "contactPhone", str(existing, "contact_phone")),
                val(p, "relatedBizType", str(existing, "related_biz_type")), val(p, "relatedBizNo", str(existing, "related_biz_no")),
                val(p, "relatedBizName", str(existing, "related_biz_name")),
                amounts.contractAmount, amounts.purchaseAmount, amounts.paymentAmount, amounts.unpaidAmount, amounts.invoiceAmount, amounts.uninvoicedAmount,
                amounts.initialAudit.contractAmount, amounts.initialAudit.purchaseAmount, amounts.initialAudit.paymentAmount,
                amounts.initialAudit.unpaidAmount, amounts.initialAudit.invoiceAmount, amounts.initialAudit.uninvoicedAmount,
                amounts.supervisionAudit.contractAmount, amounts.supervisionAudit.purchaseAmount, amounts.supervisionAudit.paymentAmount,
                amounts.supervisionAudit.unpaidAmount, amounts.supervisionAudit.invoiceAmount, amounts.supervisionAudit.uninvoicedAmount,
                amounts.recertificationAudit.contractAmount, amounts.recertificationAudit.purchaseAmount, amounts.recertificationAudit.paymentAmount,
                amounts.recertificationAudit.unpaidAmount, amounts.recertificationAudit.invoiceAmount, amounts.recertificationAudit.uninvoicedAmount,
                val(p, "contractStatus", str(existing, "contract_status")), paymentStatus(amounts.contractAmount, amounts.paymentAmount),
                invoiceStatus(amounts.contractAmount, amounts.invoiceAmount),
                emptyToNull(p.get("signDate")), emptyToNull(p.get("effectiveDate")), emptyToNull(p.get("expiryDate")),
                emptyToNull(p.get("nextPaymentDate")), val(p, "riskNote", str(existing, "risk_note")),
                val(p, "remark", str(existing, "remark")), longOrNull(p.get("sourceOpportunityId")), id);
        updateNewContractFields(id, p);
        markOpportunityContract(p.get("sourceOpportunityId"), id);
        return ApiResponse.ok(null);
    }

    private void updateNewContractFields(Long id, Map<String, Object> p) {
        if (id == null || p == null || !(p.containsKey("initialCertificationFee") || p.containsKey("contractCategory"))) return;
        jdbcTemplate.update("""
                update biz_contract set
                  contract_category=?, other_fee_items_json=?, company_id=?, template_id=?, template_version=?,
                  initial_certification_fee=?, annual_supervision_fee=?, enterprise_material_fee=?,
                  other_fee_name=?, other_fee_amount=?,
                  initial_paid=?, initial_payment_amount=?, annual_paid=?, annual_payment_amount=?,
                  material_paid=?, material_payment_amount=?, other_paid=?, other_payment_amount=?,
                  contract_courier_no=?, basic_note=?, contract_note=?, process_note=?, payment_note=?, archive_note=?
                where id=? and deleted=0
                """,
                val(p, "contractCategory", "certification"), val(p, "otherFeeItemsJson", ""),
                longOrNull(p.get("companyId")), longOrNull(p.get("templateId")), val(p, "templateVersion", ""),
                doubleValue(p.get("initialCertificationFee")), doubleValue(p.get("annualSupervisionFee")),
                doubleValue(p.get("enterpriseMaterialFee")), val(p, "otherFeeName", ""),
                doubleValue(p.get("otherFeeAmount")), truthy(p.get("initialPaid")) ? 1 : 0,
                doubleValue(p.get("initialPaymentAmount")), truthy(p.get("annualPaid")) ? 1 : 0,
                doubleValue(p.get("annualPaymentAmount")), truthy(p.get("materialPaid")) ? 1 : 0,
                doubleValue(p.get("materialPaymentAmount")), truthy(p.get("otherPaid")) ? 1 : 0,
                doubleValue(p.get("otherPaymentAmount")), val(p, "contractCourierNo", ""),
                val(p, "basicNote", ""), val(p, "contractNote", ""), val(p, "processNote", ""),
                val(p, "paymentNote", ""), val(p, "archiveNote", ""), id);
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    private Amounts amountsWithExisting(Map<String, Object> p, Map<String, Object> existing) {
        boolean hasStageAmounts = hasAny(p,
                "initialAuditContractAmount", "initialAuditPurchaseAmount", "initialAuditPaymentAmount", "initialAuditInvoiceAmount",
                "supervisionAuditContractAmount", "supervisionAuditPurchaseAmount", "supervisionAuditPaymentAmount", "supervisionAuditInvoiceAmount",
                "recertificationAuditContractAmount", "recertificationAuditPurchaseAmount", "recertificationAuditPaymentAmount", "recertificationAuditInvoiceAmount");
        // 更新时若无阶段金额，从现有记录读取以保留各阶段原有数据
        StageAmounts initialAudit = stageAmounts(p, "initialAudit",
                hasStageAmounts ? 0 : doubleValue(p.containsKey("contractAmount") ? p.get("contractAmount") : existing.get("initial_audit_contract_amount")),
                hasStageAmounts ? 0 : doubleValue(p.containsKey("purchaseAmount") ? p.get("purchaseAmount") : existing.get("initial_audit_purchase_amount")),
                hasStageAmounts ? 0 : doubleValue(p.containsKey("paymentAmount") ? p.get("paymentAmount") : existing.get("initial_audit_payment_amount")),
                hasStageAmounts ? 0 : doubleValue(p.containsKey("invoiceAmount") ? p.get("invoiceAmount") : existing.get("initial_audit_invoice_amount")));
        StageAmounts supervisionAudit = hasStageAmounts
                ? stageAmounts(p, "supervisionAudit", 0, 0, 0, 0)
                : new StageAmounts(doubleValue(existing.get("supervision_audit_contract_amount")),
                        doubleValue(existing.get("supervision_audit_purchase_amount")),
                        doubleValue(existing.get("supervision_audit_payment_amount")),
                        Math.max(doubleValue(existing.get("supervision_audit_contract_amount")) - doubleValue(existing.get("supervision_audit_payment_amount")), 0),
                        doubleValue(existing.get("supervision_audit_invoice_amount")),
                        Math.max(doubleValue(existing.get("supervision_audit_contract_amount")) - doubleValue(existing.get("supervision_audit_invoice_amount")), 0));
        StageAmounts recertificationAudit = hasStageAmounts
                ? stageAmounts(p, "recertificationAudit", 0, 0, 0, 0)
                : new StageAmounts(doubleValue(existing.get("recertification_audit_contract_amount")),
                        doubleValue(existing.get("recertification_audit_purchase_amount")),
                        doubleValue(existing.get("recertification_audit_payment_amount")),
                        Math.max(doubleValue(existing.get("recertification_audit_contract_amount")) - doubleValue(existing.get("recertification_audit_payment_amount")), 0),
                        doubleValue(existing.get("recertification_audit_invoice_amount")),
                        Math.max(doubleValue(existing.get("recertification_audit_contract_amount")) - doubleValue(existing.get("recertification_audit_invoice_amount")), 0));
        double contractAmount = initialAudit.contractAmount + supervisionAudit.contractAmount + recertificationAudit.contractAmount;
        double purchaseAmount = initialAudit.purchaseAmount + supervisionAudit.purchaseAmount + recertificationAudit.purchaseAmount;
        double paymentAmount = initialAudit.paymentAmount + supervisionAudit.paymentAmount + recertificationAudit.paymentAmount;
        double invoiceAmount = initialAudit.invoiceAmount + supervisionAudit.invoiceAmount + recertificationAudit.invoiceAmount;
        return new Amounts(contractAmount, purchaseAmount, paymentAmount,
                Math.max(contractAmount - paymentAmount, 0),
                invoiceAmount, Math.max(contractAmount - invoiceAmount, 0),
                initialAudit, supervisionAudit, recertificationAudit);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        jdbcTemplate.update("update biz_contract set deleted=1 where id=? and " + scope, id);
        return ApiResponse.ok(null);
    }

    private void requireVisible(Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        Long count = jdbcTemplate.queryForObject(
                "select count(*) from biz_contract where deleted=0 and id=? and " + scope, Long.class, id);
        if (count == null || count <= 0) {
            throw new IllegalArgumentException("无权访问该记录");
        }
    }

    private void addIndexIfMissing(String table, String indexName, String... columns) {
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.statistics
                where table_schema=database() and table_name=? and index_name=?
                """, Integer.class, table, indexName);
        if (exists == null || exists == 0) {
            String cols = String.join(",", columns);
            jdbcTemplate.execute("alter table " + table + " add index " + indexName + "(" + cols + ")");
        }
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

    private void addAmountStageColumns(String prefix) {
        addColumn("biz_contract", prefix + "_contract_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", prefix + "_purchase_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", prefix + "_payment_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", prefix + "_unpaid_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", prefix + "_invoice_amount", "decimal(12,2) default 0");
        addColumn("biz_contract", prefix + "_uninvoiced_amount", "decimal(12,2) default 0");
    }

    private String nextNo() {
        String maxNo = jdbcTemplate.queryForObject("select max(contract_no) from biz_contract where contract_no regexp '^HT-[0-9]+$'", String.class);
        int next = 1;
        if (maxNo != null && maxNo.startsWith("HT-")) {
            try {
                next = Integer.parseInt(maxNo.substring(3)) + 1;
            } catch (Exception ignored) {
                next = 1;
            }
        }
        return "HT-" + String.format("%04d", next);
    }

    private Amounts amounts(Map<String, Object> p) {
        boolean hasStageAmounts = hasAny(p,
                "initialAuditContractAmount", "initialAuditPurchaseAmount", "initialAuditPaymentAmount", "initialAuditInvoiceAmount",
                "supervisionAuditContractAmount", "supervisionAuditPurchaseAmount", "supervisionAuditPaymentAmount", "supervisionAuditInvoiceAmount",
                "recertificationAuditContractAmount", "recertificationAuditPurchaseAmount", "recertificationAuditPaymentAmount", "recertificationAuditInvoiceAmount");
        StageAmounts initialAudit = stageAmounts(p, "initialAudit",
                hasStageAmounts ? 0 : doubleValue(p.get("contractAmount")),
                hasStageAmounts ? 0 : doubleValue(p.get("purchaseAmount")),
                hasStageAmounts ? 0 : doubleValue(p.get("paymentAmount")),
                hasStageAmounts ? 0 : doubleValue(p.get("invoiceAmount")));
        StageAmounts supervisionAudit = stageAmounts(p, "supervisionAudit", 0, 0, 0, 0);
        StageAmounts recertificationAudit = stageAmounts(p, "recertificationAudit", 0, 0, 0, 0);
        double contractAmount = initialAudit.contractAmount + supervisionAudit.contractAmount + recertificationAudit.contractAmount;
        double purchaseAmount = initialAudit.purchaseAmount + supervisionAudit.purchaseAmount + recertificationAudit.purchaseAmount;
        double paymentAmount = initialAudit.paymentAmount + supervisionAudit.paymentAmount + recertificationAudit.paymentAmount;
        double invoiceAmount = initialAudit.invoiceAmount + supervisionAudit.invoiceAmount + recertificationAudit.invoiceAmount;
        return new Amounts(contractAmount, purchaseAmount, paymentAmount,
                Math.max(contractAmount - paymentAmount, 0),
                invoiceAmount, Math.max(contractAmount - invoiceAmount, 0),
                initialAudit, supervisionAudit, recertificationAudit);
    }

    private StageAmounts stageAmounts(Map<String, Object> p, String prefix,
                                      double fallbackContract, double fallbackPurchase,
                                      double fallbackPayment, double fallbackInvoice) {
        double contractAmount = doubleOrFallback(p.get(prefix + "ContractAmount"), fallbackContract);
        double purchaseAmount = doubleOrFallback(p.get(prefix + "PurchaseAmount"), fallbackPurchase);
        double paymentAmount = doubleOrFallback(p.get(prefix + "PaymentAmount"), fallbackPayment);
        double invoiceAmount = doubleOrFallback(p.get(prefix + "InvoiceAmount"), fallbackInvoice);
        return new StageAmounts(contractAmount, purchaseAmount, paymentAmount,
                Math.max(contractAmount - paymentAmount, 0),
                invoiceAmount, Math.max(contractAmount - invoiceAmount, 0));
    }

    private boolean hasAny(Map<String, Object> p, String... keys) {
        for (String key : keys) {
            Object value = p.get(key);
            if (value != null && !String.valueOf(value).isBlank()) return true;
        }
        return false;
    }

    private double doubleOrFallback(Object value, double fallback) {
        if (value == null || String.valueOf(value).isBlank()) return fallback;
        return doubleValue(value);
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null || String.valueOf(v).isBlank() ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private Object longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private void markOpportunityContract(Object opportunityId, Long contractId) {
        Object id = longOrNull(opportunityId);
        if (id == null || contractId == null) return;
        jdbcTemplate.update("update biz_opportunity set converted_contract_id=?, result_status='成交', archived=1 where id=? and deleted=0", contractId, id);
    }

    private void validateSourceOpportunity(Object opportunityId, Long currentContractId, HttpServletRequest request) {
        Object id = longOrNull(opportunityId);
        if (id == null) return;
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "o", true);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select o.id, o.result_status, o.archived, o.converted_contract_id
                from biz_opportunity o
                where o.id=? and o.deleted=0 and %s
                """.formatted(scope), id);
        if (rows.isEmpty()) {
            throw new IllegalArgumentException("无权操作该来源商机");
        }
        Map<String, Object> row = rows.get(0);
        if (!"成交".equals(String.valueOf(row.get("result_status"))) || !truthy(row.get("archived"))) {
            throw new IllegalArgumentException("仅成单归档商机可转合同");
        }
        Object converted = row.get("converted_contract_id");
        if (converted != null) {
            Long convertedId = Long.parseLong(String.valueOf(converted));
            if (currentContractId == null || !convertedId.equals(currentContractId)) {
                throw new IllegalArgumentException("该商机已转入合同管理，请勿重复转换");
            }
        }
    }

    private boolean truthy(Object value) {
        if (value == null) return false;
        if (value instanceof Boolean b) return b;
        if (value instanceof Number n) return n.intValue() != 0;
        String s = String.valueOf(value);
        return "1".equals(s) || "true".equalsIgnoreCase(s);
    }

    private double doubleValue(Object v) {
        if (v == null || String.valueOf(v).isBlank()) return 0;
        try {
            return Double.parseDouble(String.valueOf(v).replace(",", "").replace("￥", "").replace("¥", "").replace("元", "").trim());
        } catch (Exception ignored) {
            return 0;
        }
    }

    private String paymentStatus(double contractAmount, double paymentAmount) {
        if (paymentAmount <= 0) return "未回款";
        if (contractAmount > 0 && paymentAmount >= contractAmount) return "已回款";
        return "部分回款";
    }

    private String invoiceStatus(double contractAmount, double invoiceAmount) {
        if (invoiceAmount <= 0) return "未开票";
        if (contractAmount > 0 && invoiceAmount >= contractAmount) return "已开票";
        return "部分开票";
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private Object money(String sql) {
        Object value = jdbcTemplate.queryForObject(sql, Object.class);
        return value == null ? 0 : value;
    }

    private String contractPeriodCondition(PeriodSelection selection, String alias) {
        if ("all".equals(selection.period())) return "1=1";
        String prefix = alias == null || alias.isBlank() ? "" : alias + ".";
        String dateExpr = "ifnull(" + prefix + "sign_date, ifnull(" + prefix + "effective_date, date(" + prefix + "updated_at)))";
        return switch (selection.period()) {
            case "quarter" -> "year(" + dateExpr + ")=" + selection.year() + " and quarter(" + dateExpr + ")=" + selection.quarter();
            case "month" -> "year(" + dateExpr + ")=" + selection.year() + " and month(" + dateExpr + ")=" + selection.month();
            default -> "year(" + dateExpr + ")=" + selection.year();
        };
    }

    private PeriodSelection normalizeSelection(String period, Integer year, Integer quarter, Integer month) {
        LocalDate now = LocalDate.now();
        String normalizedPeriod = switch (period == null ? "all" : period) {
            case "year", "quarter", "month" -> period;
            default -> "all";
        };
        int normalizedYear = year == null ? now.getYear() : Math.max(2000, Math.min(2100, year));
        int normalizedQuarter = quarter == null ? ((now.getMonthValue() - 1) / 3 + 1) : Math.max(1, Math.min(4, quarter));
        int normalizedMonth = month == null ? now.getMonthValue() : Math.max(1, Math.min(12, month));
        return new PeriodSelection(normalizedPeriod, normalizedYear, normalizedQuarter, normalizedMonth);
    }

    private record PeriodSelection(String period, int year, int quarter, int month) {}

    private record StageAmounts(double contractAmount, double purchaseAmount, double paymentAmount,
                                double unpaidAmount, double invoiceAmount, double uninvoicedAmount) {}

    private record Amounts(double contractAmount, double purchaseAmount, double paymentAmount,
                           double unpaidAmount, double invoiceAmount, double uninvoicedAmount,
                           StageAmounts initialAudit, StageAmounts supervisionAudit, StageAmounts recertificationAudit) {}
}
