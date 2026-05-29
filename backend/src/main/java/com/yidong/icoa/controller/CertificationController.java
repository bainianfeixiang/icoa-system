package com.yidong.icoa.controller;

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
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/certifications")
public class CertificationController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public CertificationController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumnIfMissing("certification_subject", "varchar(200) default null");
        addColumnIfMissing("customer_contact", "varchar(100) default null");
        addColumnIfMissing("customer_phone", "varchar(100) default null");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword, HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select *
                from biz_certification
                where deleted=0 and (
                """ + scope + """
                  ) and (
                    certified_company like ?
                    or ifnull(certification_body,'') like ?
                    or ifnull(certification_subject,'') like ?
                    or ifnull(customer_contact,'') like ?
                    or ifnull(customer_phone,'') like ?
                  )
                order by updated_at desc
                limit 500
                """, like, like, like, like, like));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> c, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String no = val(c, "certNo", "C" + System.currentTimeMillis()).toString();
        jdbcTemplate.update("""
                insert into biz_certification(
                  cert_no, certified_company, certification_body, certification_subject, certification_standard,
                  customer_contact, customer_phone, certificate_no, cert_price, purchase_price, net_sales_amount,
                  initial_audit_date, issue_date, expiry_date, annual_review_plan, next_review_date, status, owner_name, remark,
                  created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(c, "certifiedCompany", ""), val(c, "certificationBody", ""),
                val(c, "certificationSubject", ""), val(c, "certificationStandard", ""),
                val(c, "customerContact", ""), val(c, "customerPhone", ""), val(c, "certificateNo", ""),
                number(c.get("certPrice")), number(c.get("purchasePrice")), number(c.get("netSalesAmount")),
                emptyToNull(c.get("initialAuditDate")), emptyToNull(c.get("issueDate")), emptyToNull(c.get("expiryDate")),
                val(c, "annualReviewPlan", ""), emptyToNull(c.get("nextReviewDate")),
                val(c, "status", "审核安排中"), val(c, "ownerName", dataScopeService.currentRealName(user)), val(c, "remark", ""),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_certification where cert_no=? order by id desc limit 1", Long.class, no);
        return ApiResponse.ok(Map.of("id", id, "certNo", no));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> c, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        jdbcTemplate.update("""
                update biz_certification
                set certified_company=?, certification_body=?, certification_subject=?, certification_standard=?,
                    customer_contact=?, customer_phone=?, certificate_no=?, cert_price=?, purchase_price=?,
                    net_sales_amount=?, initial_audit_date=?, issue_date=?, expiry_date=?, annual_review_plan=?,
                    next_review_date=?, status=?, owner_name=?, remark=?
                where id=? and (
                """ + scope + """
                )
                """,
                val(c, "certifiedCompany", ""), val(c, "certificationBody", ""),
                val(c, "certificationSubject", ""), val(c, "certificationStandard", ""),
                val(c, "customerContact", ""), val(c, "customerPhone", ""), val(c, "certificateNo", ""),
                number(c.get("certPrice")), number(c.get("purchasePrice")), number(c.get("netSalesAmount")),
                emptyToNull(c.get("initialAuditDate")), emptyToNull(c.get("issueDate")), emptyToNull(c.get("expiryDate")),
                val(c, "annualReviewPlan", ""), emptyToNull(c.get("nextReviewDate")),
                val(c, "status", "审核安排中"), val(c, "ownerName", ""), val(c, "remark", ""), id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        jdbcTemplate.update("update biz_certification set deleted=1 where id=? and " + scope, id);
        return ApiResponse.ok(null);
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private Object number(Object v) {
        if (v == null || String.valueOf(v).isBlank()) return 0;
        return String.valueOf(v).replace(",", "").trim();
    }

    private void addColumnIfMissing(String columnName, String definition) {
        Integer count = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.columns
                where table_schema = database()
                  and table_name = 'biz_certification'
                  and column_name = ?
                """, Integer.class, columnName);
        if (count == null || count == 0) {
            jdbcTemplate.execute("alter table biz_certification add column " + columnName + " " + definition);
        }
    }
}
