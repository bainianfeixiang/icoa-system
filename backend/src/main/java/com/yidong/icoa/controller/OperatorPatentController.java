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
@RequestMapping("/api/operator-patents")
public class OperatorPatentController {
    private static final String DISCLOSURE_FILE = "交底书";
    private static final String SEARCH_REPORT_FILE = "检索报告";

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public OperatorPatentController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumn("biz_operator_patent", "client_company_contact", "VARCHAR(100) DEFAULT NULL");
        addColumn("biz_operator_patent", "patent_summary", "TEXT DEFAULT NULL");
        addColumn("biz_operator_patent", "customer_contact", "VARCHAR(100) DEFAULT NULL");
        addColumn("biz_operator_patent", "order_amount", "DECIMAL(12,2) DEFAULT 0");
        addColumn("biz_operator_patent", "purchase_amount", "DECIMAL(12,2) DEFAULT 0");
        jdbcTemplate.execute("""
                create table if not exists biz_operator_patent_file (
                  id bigint primary key auto_increment,
                  operator_patent_id bigint not null,
                  file_category varchar(32) not null,
                  file_name varchar(255) not null,
                  file_type varchar(100) default null,
                  file_path varchar(500) not null,
                  file_url varchar(500) not null,
                  file_size bigint default 0,
                  uploaded_at datetime not null default current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_operator_patent_file_ref (operator_patent_id),
                  index idx_operator_patent_file_category (file_category)
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "p", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select p.*,
                       (select count(*) from biz_operator_patent_file f where f.operator_patent_id=p.id and f.deleted=0) file_count,
                       (select count(*) from biz_operator_patent_file f where f.operator_patent_id=p.id and f.deleted=0 and f.file_category=?) disclosure_file_count,
                       (select count(*) from biz_operator_patent_file f where f.operator_patent_id=p.id and f.deleted=0 and f.file_category=?) search_report_file_count
                from biz_operator_patent p
                where p.deleted=0 and %s
                  and (ifnull(p.patent_no,'') like ?
                    or ifnull(p.operator_customer,'') like ?
                    or ifnull(p.belong_company,'') like ?
                    or ifnull(p.client_company_contact,'') like ?
                    or ifnull(p.customer_contact,'') like ?
                    or ifnull(p.patent_name,'') like ?)
                order by p.updated_at desc
                limit 500
                """.formatted(scope), DISCLOSURE_FILE, SEARCH_REPORT_FILE, like, like, like, like, like, like));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        Map<String, Object> data = new HashMap<>();
        data.put("total", count("select count(*) from biz_operator_patent where deleted=0 and " + scope));
        data.put("pendingDisclosure", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and disclosure_status in ('未提供','已通知','需补充')"));
        data.put("searching", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and search_report_status in ('未检索','检索中','需复核')"));
        data.put("unpaid", count("select count(*) from biz_operator_patent where deleted=0 and " + scope + " and ifnull(payment_amount,0) < ifnull(order_amount, ifnull(quote_amount,0))"));
        data.put("archivePending", count("""
                select count(*)
                from biz_operator_patent p
                where p.deleted=0 and %s and (
                  not exists (select 1 from biz_operator_patent_file f where f.operator_patent_id=p.id and f.deleted=0 and f.file_category='%s')
                  or not exists (select 1 from biz_operator_patent_file f where f.operator_patent_id=p.id and f.deleted=0 and f.file_category='%s')
                )
                """.formatted(dataScopeService.scopeCondition(dataScopeService.currentUser(request), "p", true), DISCLOSURE_FILE, SEARCH_REPORT_FILE)));
        data.put("orderTotal", jdbcTemplate.queryForObject("select ifnull(sum(ifnull(order_amount, quote_amount)),0) from biz_operator_patent where deleted=0 and " + scope, Object.class));
        data.put("purchaseTotal", jdbcTemplate.queryForObject("select ifnull(sum(ifnull(purchase_amount, purchase_cost)),0) from biz_operator_patent where deleted=0 and " + scope, Object.class));
        data.put("paymentTotal", jdbcTemplate.queryForObject("select ifnull(sum(payment_amount),0) from biz_operator_patent where deleted=0 and " + scope, Object.class));
        data.put("unpaidTotal", jdbcTemplate.queryForObject("select ifnull(sum(greatest(ifnull(order_amount, quote_amount)-ifnull(payment_amount,0),0)),0) from biz_operator_patent where deleted=0 and " + scope, Object.class));
        data.put("quoteTotal", data.get("orderTotal"));
        return ApiResponse.ok(data);
    }

    @GetMapping("/{id}/files")
    public ApiResponse<List<Map<String, Object>>> files(@PathVariable Long id, HttpServletRequest request) {
        requireVisible(id, request);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, operator_patent_id, file_category, file_name, file_type, file_url, file_size, uploaded_at,
                       concat('/icoa/api/operator-patents/files/', id, '/download') download_url
                from biz_operator_patent_file
                where deleted=0 and operator_patent_id=?
                order by uploaded_at desc
                """, id));
    }

    @PostMapping("/{id}/files")
    public ApiResponse<Object> uploadFile(@PathVariable Long id,
                                          @RequestParam(defaultValue = "其他资料") String fileCategory,
                                          @RequestParam("file") MultipartFile file,
                                          HttpServletRequest request) throws Exception {
        requireVisible(id, request);
        Files.createDirectories(Path.of(uploadDir, "operator-patents"));
        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + originalName.replaceAll("[\\\\/]+", "_");
        Path target = Path.of(uploadDir, "operator-patents", safeName);
        file.transferTo(target);
        String url = "/icoa/uploads/operator-patents/" + safeName;
        jdbcTemplate.update("""
                insert into biz_operator_patent_file(operator_patent_id, file_category, file_name, file_type, file_path, file_url, file_size)
                values(?,?,?,?,?,?,?)
                """, id, fileCategory, originalName, file.getContentType(), target.toString(), url, file.getSize());
        refreshArchiveStatus(id);
        return ApiResponse.ok(Map.of("url", url));
    }

    @DeleteMapping("/files/{fileId}")
    public ApiResponse<Object> deleteFile(@PathVariable Long fileId, HttpServletRequest request) {
        Long patentId = jdbcTemplate.queryForObject("select operator_patent_id from biz_operator_patent_file where id=? and deleted=0", Long.class, fileId);
        if (patentId == null) return ApiResponse.ok(null);
        requireVisible(patentId, request);
        jdbcTemplate.update("update biz_operator_patent_file set deleted=1 where id=? and deleted=0", fileId);
        refreshArchiveStatus(patentId);
        return ApiResponse.ok(null);
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String no = nextPatentNo();
        Object orderAmount = number(first(p, "orderAmount", "quoteAmount"));
        Object purchaseAmount = number(first(p, "purchaseAmount", "purchaseCost"));
        Object paymentAmount = number(p.get("paymentAmount"));
        String ownerName = String.valueOf(val(p, "ownerName", dataScopeService.currentRealName(user)));
        jdbcTemplate.update("""
                insert into biz_operator_patent(
                  patent_no, operator_customer, belong_company, client_company_contact, patent_name, patent_type, patent_summary,
                  customer_contact, technical_direction, technical_contact, inventors, disclosure_status, search_report_status,
                  order_amount, quote_amount, purchase_amount, purchase_cost, net_sales_amount, payment_status, payment_amount, unpaid_amount,
                  archive_status, current_progress, submit_date, acceptance_date, authorization_date, patent_number, owner_name, remark,
                  created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(p, "operatorCustomer", ""), val(p, "belongCompany", ""), val(p, "clientCompanyContact", ""),
                val(p, "patentName", ""), patentType(p), val(p, "patentSummary", ""),
                val(p, "customerContact", ""), val(p, "technicalDirection", ""), val(p, "technicalContact", ""), val(p, "inventors", ""),
                val(p, "disclosureStatus", "未提供"), val(p, "searchReportStatus", "未检索"),
                orderAmount, orderAmount, purchaseAmount, purchaseAmount, netSalesAmount(orderAmount, purchaseAmount), paymentStatus(orderAmount, paymentAmount), paymentAmount,
                unpaidAmount(orderAmount, paymentAmount), val(p, "archiveStatus", "未上传"), val(p, "currentProgress", "待交底"),
                emptyToNull(p.get("submitDate")), emptyToNull(p.get("acceptanceDate")), emptyToNull(p.get("authorizationDate")),
                val(p, "patentNumber", ""), ownerName, val(p, "remark", ""),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_operator_patent where patent_no=?", Long.class, no);
        return ApiResponse.ok(Map.of("id", id, "patentNo", no));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "", true);
        // 读取现有记录，未传入的字段保留原值
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_operator_patent where id=? and deleted=0 and " + scope, id);
        Object orderAmount = p.containsKey("orderAmount") || p.containsKey("quoteAmount")
                ? number(first(p, "orderAmount", "quoteAmount")) : existing.get("order_amount");
        Object purchaseAmount = p.containsKey("purchaseAmount") || p.containsKey("purchaseCost")
                ? number(first(p, "purchaseAmount", "purchaseCost")) : existing.get("purchase_amount");
        Object paymentAmount = p.containsKey("paymentAmount") ? number(p.get("paymentAmount")) : existing.get("payment_amount");
        jdbcTemplate.update("""
                update biz_operator_patent set
                  operator_customer=?, belong_company=?, client_company_contact=?, patent_name=?, patent_type=?, patent_summary=?,
                  customer_contact=?, technical_direction=?, technical_contact=?, inventors=?, disclosure_status=?, search_report_status=?,
                  order_amount=?, quote_amount=?, purchase_amount=?, purchase_cost=?, net_sales_amount=?, payment_status=?, payment_amount=?, unpaid_amount=?,
                  archive_status=?, current_progress=?, submit_date=?, acceptance_date=?, authorization_date=?, patent_number=?, owner_name=?, remark=?
                where id=? and %s
                """.formatted(scope),
                val(p, "operatorCustomer", str(existing, "operator_customer")),
                val(p, "belongCompany", str(existing, "belong_company")),
                val(p, "clientCompanyContact", str(existing, "client_company_contact")),
                val(p, "patentName", str(existing, "patent_name")),
                p.containsKey("patentType") ? patentType(p) : str(existing, "patent_type"),
                val(p, "patentSummary", str(existing, "patent_summary")),
                val(p, "customerContact", str(existing, "customer_contact")),
                val(p, "technicalDirection", str(existing, "technical_direction")),
                val(p, "technicalContact", str(existing, "technical_contact")),
                val(p, "inventors", str(existing, "inventors")),
                val(p, "disclosureStatus", str(existing, "disclosure_status")),
                val(p, "searchReportStatus", str(existing, "search_report_status")),
                orderAmount, orderAmount, purchaseAmount, purchaseAmount,
                netSalesAmount(orderAmount, purchaseAmount), paymentStatus(orderAmount, paymentAmount), paymentAmount,
                unpaidAmount(orderAmount, paymentAmount),
                val(p, "archiveStatus", str(existing, "archive_status")),
                val(p, "currentProgress", str(existing, "current_progress")),
                p.containsKey("submitDate") ? emptyToNull(p.get("submitDate")) : existing.get("submit_date"),
                p.containsKey("acceptanceDate") ? emptyToNull(p.get("acceptanceDate")) : existing.get("acceptance_date"),
                p.containsKey("authorizationDate") ? emptyToNull(p.get("authorizationDate")) : existing.get("authorization_date"),
                val(p, "patentNumber", str(existing, "patent_number")),
                val(p, "ownerName", str(existing, "owner_name")),
                val(p, "remark", str(existing, "remark")), id);
        refreshArchiveStatus(id);
        return ApiResponse.ok(null);
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        jdbcTemplate.update("update biz_operator_patent set deleted=1 where id=? and " + scope, id);
        return ApiResponse.ok(null);
    }

    private void requireVisible(Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        Long count = count("select count(*) from biz_operator_patent where deleted=0 and id=" + id + " and " + scope);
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

    private String nextPatentNo() {
        String maxNo = jdbcTemplate.queryForObject("""
                select max(patent_no)
                from biz_operator_patent
                where patent_no regexp '^DZL-[0-9]+$'
                """, String.class);
        int next = 1;
        if (maxNo != null && maxNo.startsWith("DZL-")) {
            try {
                next = Integer.parseInt(maxNo.substring(4)) + 1;
            } catch (Exception ignored) {
                next = 1;
            }
        }
        return "DZL-" + String.format("%04d", next);
    }

    private void refreshArchiveStatus(Long id) {
        Long disclosure = count("select count(*) from biz_operator_patent_file where deleted=0 and operator_patent_id=" + id + " and file_category='" + DISCLOSURE_FILE + "'");
        Long search = count("select count(*) from biz_operator_patent_file where deleted=0 and operator_patent_id=" + id + " and file_category='" + SEARCH_REPORT_FILE + "'");
        String status = disclosure > 0 && search > 0 ? "已补齐" : (disclosure > 0 || search > 0 ? "部分补齐" : "待补齐");
        jdbcTemplate.update("update biz_operator_patent set archive_status=? where id=?", status, id);
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null || String.valueOf(v).isBlank() ? def : v;
    }

    private Object first(Map<String, Object> p, String preferred, String fallback) {
        Object v = p.get(preferred);
        return v == null || String.valueOf(v).isBlank() ? p.get(fallback) : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private Object number(Object v) {
        if (v == null || String.valueOf(v).isBlank()) return 0;
        return String.valueOf(v).replace(",", "").replace("￥", "").replace("¥", "").replace("元", "").trim();
    }

    private String paymentStatus(Object orderAmount, Object paymentAmount) {
        double order = doubleValue(orderAmount);
        double paid = doubleValue(paymentAmount);
        if (paid <= 0) return "未回款";
        if (order > 0 && paid >= order) return "已回款";
        return "部分回款";
    }

    private double netSalesAmount(Object orderAmount, Object purchaseAmount) {
        return Math.max(doubleValue(orderAmount) - doubleValue(purchaseAmount), 0);
    }

    private double unpaidAmount(Object orderAmount, Object paymentAmount) {
        return Math.max(doubleValue(orderAmount) - doubleValue(paymentAmount), 0);
    }

    private double doubleValue(Object v) {
        try {
            return Double.parseDouble(String.valueOf(number(v)));
        } catch (Exception ignored) {
            return 0;
        }
    }

    private String patentType(Map<String, Object> p) {
        String value = String.valueOf(val(p, "patentType", "发明专利"));
        return switch (value) {
            case "发明专利", "实用新型", "外观设计", "技术交底书" -> value;
            default -> "发明专利";
        };
    }
}
