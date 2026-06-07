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
                  deleted tinyint not null default 0
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("biz_contract", "created_by", "bigint default null");
        addColumn("biz_contract", "created_by_name", "varchar(100) default null");
        addColumn("biz_contract", "source_opportunity_id", "bigint default null");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "c", false);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select c.*,
                       (select count(*) from biz_business_file f where f.biz_type='CONTRACT' and f.biz_id=c.id and f.deleted=0) file_count
                from biz_contract c
                where c.deleted=0 and %s
                  and (ifnull(c.contract_no,'') like ?
                    or ifnull(c.contract_name,'') like ?
                    or ifnull(c.customer_name,'') like ?
                    or ifnull(c.client_company,'') like ?
                    or ifnull(c.related_biz_name,'') like ?)
                order by c.updated_at desc
                limit 500
                """.formatted(scope), like, like, like, like, like));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        Map<String, Object> data = new HashMap<>();
        data.put("total", count("select count(*) from biz_contract where deleted=0 and " + scope));
        data.put("contractTotal", money("select ifnull(sum(contract_amount),0) from biz_contract where deleted=0 and " + scope));
        data.put("purchaseTotal", money("select ifnull(sum(purchase_amount),0) from biz_contract where deleted=0 and " + scope));
        data.put("paymentTotal", money("select ifnull(sum(payment_amount),0) from biz_contract where deleted=0 and " + scope));
        data.put("unpaidTotal", money("select ifnull(sum(greatest(ifnull(contract_amount,0)-ifnull(payment_amount,0),0)),0) from biz_contract where deleted=0 and " + scope));
        data.put("invoiceTotal", money("select ifnull(sum(invoice_amount),0) from biz_contract where deleted=0 and " + scope));
        data.put("expiringSoon", count("select count(*) from biz_contract where deleted=0 and " + scope + " and expiry_date is not null and expiry_date between curdate() and date_add(curdate(), interval 60 day)"));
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
        Long contractId = jdbcTemplate.queryForObject("select biz_id from biz_business_file where id=? and biz_type='CONTRACT'", Long.class, fileId);
        if (contractId == null) return ApiResponse.ok(null);
        requireVisible(contractId, request);
        jdbcTemplate.update("update biz_business_file set deleted=1 where id=? and biz_type='CONTRACT'", fileId);
        return ApiResponse.ok(null);
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String no = nextNo();
        Amounts amounts = amounts(p);
        jdbcTemplate.update("""
                insert into biz_contract(
                  contract_no, contract_name, contract_type, customer_name, client_company, contact_name, contact_phone,
                  related_biz_type, related_biz_no, related_biz_name, contract_amount, purchase_amount, payment_amount,
                  unpaid_amount, invoice_amount, uninvoiced_amount, contract_status, payment_status, invoice_status,
                  sign_date, effective_date, expiry_date, next_payment_date, risk_note, remark, source_opportunity_id,
                  created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(p, "contractName", ""), val(p, "contractType", "其他项目"), val(p, "customerName", ""), val(p, "clientCompany", ""),
                val(p, "contactName", ""), val(p, "contactPhone", ""), val(p, "relatedBizType", ""), val(p, "relatedBizNo", ""), val(p, "relatedBizName", ""),
                amounts.contractAmount, amounts.purchaseAmount, amounts.paymentAmount, amounts.unpaidAmount, amounts.invoiceAmount, amounts.uninvoicedAmount,
                val(p, "contractStatus", "草拟中"), paymentStatus(amounts.contractAmount, amounts.paymentAmount), invoiceStatus(amounts.contractAmount, amounts.invoiceAmount),
                emptyToNull(p.get("signDate")), emptyToNull(p.get("effectiveDate")), emptyToNull(p.get("expiryDate")), emptyToNull(p.get("nextPaymentDate")),
                val(p, "riskNote", ""), val(p, "remark", ""), longOrNull(p.get("sourceOpportunityId")),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_contract where contract_no=?", Long.class, no);
        markOpportunityContract(p.get("sourceOpportunityId"), id);
        return ApiResponse.ok(Map.of("id", id, "contractNo", no));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        Amounts amounts = amounts(p);
        jdbcTemplate.update("""
                update biz_contract set
                  contract_name=?, contract_type=?, customer_name=?, client_company=?, contact_name=?, contact_phone=?,
                  related_biz_type=?, related_biz_no=?, related_biz_name=?, contract_amount=?, purchase_amount=?, payment_amount=?,
                  unpaid_amount=?, invoice_amount=?, uninvoiced_amount=?, contract_status=?, payment_status=?, invoice_status=?,
                  sign_date=?, effective_date=?, expiry_date=?, next_payment_date=?, risk_note=?, remark=?, source_opportunity_id=?
                where id=? and %s
                """.formatted(scope),
                val(p, "contractName", ""), val(p, "contractType", "其他项目"), val(p, "customerName", ""), val(p, "clientCompany", ""),
                val(p, "contactName", ""), val(p, "contactPhone", ""), val(p, "relatedBizType", ""), val(p, "relatedBizNo", ""), val(p, "relatedBizName", ""),
                amounts.contractAmount, amounts.purchaseAmount, amounts.paymentAmount, amounts.unpaidAmount, amounts.invoiceAmount, amounts.uninvoicedAmount,
                val(p, "contractStatus", "草拟中"), paymentStatus(amounts.contractAmount, amounts.paymentAmount), invoiceStatus(amounts.contractAmount, amounts.invoiceAmount),
                emptyToNull(p.get("signDate")), emptyToNull(p.get("effectiveDate")), emptyToNull(p.get("expiryDate")), emptyToNull(p.get("nextPaymentDate")),
                val(p, "riskNote", ""), val(p, "remark", ""), longOrNull(p.get("sourceOpportunityId")), id);
        markOpportunityContract(p.get("sourceOpportunityId"), id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        jdbcTemplate.update("update biz_contract set deleted=1 where id=? and " + scope, id);
        return ApiResponse.ok(null);
    }

    private void requireVisible(Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        Long count = count("select count(*) from biz_contract where deleted=0 and id=" + id + " and " + scope);
        if (count <= 0) {
            throw new IllegalArgumentException("无权访问该记录");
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
        double contractAmount = doubleValue(p.get("contractAmount"));
        double purchaseAmount = doubleValue(p.get("purchaseAmount"));
        double paymentAmount = doubleValue(p.get("paymentAmount"));
        double invoiceAmount = doubleValue(p.get("invoiceAmount"));
        return new Amounts(contractAmount, purchaseAmount, paymentAmount,
                Math.max(contractAmount - paymentAmount, 0),
                invoiceAmount, Math.max(contractAmount - invoiceAmount, 0));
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
        jdbcTemplate.update("update biz_opportunity set converted_contract_id=?, stage='合同谈判' where id=? and deleted=0", contractId, id);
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

    private record Amounts(double contractAmount, double purchaseAmount, double paymentAmount,
                           double unpaidAmount, double invoiceAmount, double uninvoicedAmount) {}
}
