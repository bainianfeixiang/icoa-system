package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.poi.ss.usermodel.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/annual-review")
public class AnnualReviewController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final DataFormatter dataFormatter = new DataFormatter(Locale.CHINA);
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AnnualReviewController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
            CREATE TABLE IF NOT EXISTS biz_annual_review_import (
              id BIGINT PRIMARY KEY AUTO_INCREMENT,
              batch_id VARCHAR(64) NOT NULL,
              sheet_name VARCHAR(100) DEFAULT NULL,
              row_num INT DEFAULT 0,
              seq VARCHAR(64) DEFAULT NULL,
              company VARCHAR(200) DEFAULT NULL,
              standard VARCHAR(100) DEFAULT NULL,
              subject VARCHAR(200) DEFAULT NULL,
              expiry_date VARCHAR(100) DEFAULT NULL,
              review_action VARCHAR(100) DEFAULT NULL,
              contact VARCHAR(100) DEFAULT NULL,
              phone VARCHAR(100) DEFAULT NULL,
              content VARCHAR(500) DEFAULT NULL,
              body VARCHAR(200) DEFAULT NULL,
              remark VARCHAR(500) DEFAULT NULL,
              review_status VARCHAR(64) DEFAULT NULL,
              cell_colors VARCHAR(500) DEFAULT NULL,
              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              INDEX idx_batch (batch_id),
              INDEX idx_company (company)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        addColumn("report_backups", "target_type", "varchar(50) not null default 'REPORT'");
        addColumn("admin_verify_tokens", "operation_type", "varchar(80) default null");
        addColumn("admin_verify_tokens", "target_type", "varchar(50) default null");
        addColumn("admin_verify_tokens", "target_ids_hash", "varchar(64) default null");
    }

    @PostMapping("/import")
    public ApiResponse<Map<String, Object>> importExcel(@RequestParam(name = "file") MultipartFile file) throws Exception {
        if (file == null || file.isEmpty()) return ApiResponse.badRequest("Please upload Excel file");
        String batchId = UUID.randomUUID().toString();
        ImportStat stat = new ImportStat();
        try (InputStream in = file.getInputStream(); Workbook workbook = WorkbookFactory.create(in)) {
            for (int i = 0; i < workbook.getNumberOfSheets(); i++) importSheet(workbook.getSheetAt(i), batchId, stat);
        }
        Map<String, Object> result = stat.toMap();
        result.put("batchId", batchId);
        return ApiResponse.ok(result);
    }

    private void importSheet(Sheet sheet, String batchId, ImportStat stat) {
        int headerRow = findHeaderRow(sheet);
        if (headerRow < 0) headerRow = 0;
        Map<String, Integer> columns = headerMap(sheet.getRow(headerRow));
        for (int r = headerRow + 1; r <= sheet.getLastRowNum(); r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;
            String company = cleanCompanyName(first(row, columns, 0, "company", "gongsi", "公司名称", "企业名称"));
            if (company.isBlank()) { stat.skipped++; continue; }
            String standard = first(row, columns, 1, "standard", "认证标准");
            String subject = first(row, columns, 2, "subject", "认证类型");
            String expiryDate = normalizeDate(first(row, columns, 3, "expiry", "证书有效期"));
            String reviewAction = first(row, columns, 4, "action", "该进行");
            String contact = first(row, columns, 5, "contact", "联系人");
            String phone = first(row, columns, 6, "phone", "电话");
            String content = first(row, columns, 7, "content", "认证内容");
            String body = first(row, columns, 8, "body", "认证机构");
            String remark = first(row, columns, 9, "remark", "备注");
            String status = inferStatus(remark, reviewAction);
            if (existsIdentical(company, standard, subject, expiryDate, reviewAction, contact, phone, content, body, remark, status)) {
                stat.skipped++; continue;
            }
            jdbcTemplate.update("""
                INSERT INTO biz_annual_review_import
                (batch_id, sheet_name, row_num, seq, company, standard, subject, expiry_date,
                 review_action, contact, phone, content, body, remark, review_status, cell_colors)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, batchId, sheet.getSheetName(), r + 1, first(row, columns, -1, "seq", "序号"), company,
                    standard, subject, expiryDate, reviewAction, contact, phone, content, body, remark, status, null);
            stat.inserted++;
        }
    }

    @GetMapping("/rows")
    public ApiResponse<Map<String, Object>> listRows(@RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "pageSize", defaultValue = "10") int pageSize,
            @RequestParam(name = "filter", defaultValue = "") String filter,
            @RequestParam(name = "keyword", defaultValue = "") String keyword,
            @RequestParam(name = "body", defaultValue = "") String bodyFilter) {
        StringBuilder where = new StringBuilder("WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        appendFilter(where, filter);
        if (keyword != null && !keyword.isBlank()) { where.append("AND company LIKE ? "); params.add("%" + keyword + "%"); }
        if (bodyFilter != null && !bodyFilter.isBlank()) { where.append("AND body = ? "); params.add(bodyFilter); }
        Long total = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM biz_annual_review_import " + where, Long.class, params.toArray());
        List<Map<String, Object>> rows;
        if (pageSize <= 0) {
            rows = jdbcTemplate.queryForList("SELECT * FROM biz_annual_review_import " + where + "ORDER BY id ASC", params.toArray());
        } else {
            int offset = Math.max(0, (page - 1) * pageSize);
            List<Object> args = new ArrayList<>(params); args.add(pageSize); args.add(offset);
            rows = jdbcTemplate.queryForList("SELECT * FROM biz_annual_review_import " + where + "ORDER BY id ASC LIMIT ? OFFSET ?", args.toArray());
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", total == null ? 0 : total);
        result.put("page", page); result.put("pageSize", pageSize); result.put("rows", rows);
        return ApiResponse.ok(result);
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", count("SELECT COUNT(*) FROM biz_annual_review_import"));
        data.put("within60", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY)"));
        data.put("within30", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)"));
        data.put("within15", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 15 DAY)"));
        data.put("overdue", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE (expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') < CURDATE()) OR review_status IN ('暂停','撤销','失效')"));
        data.put("handled", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE review_status IN ('已对接','已审核','已申报','年审完成')"));
        data.put("recert", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE review_action LIKE '%再%' OR subject LIKE '%再%'"));
        data.put("monthFocus", count("SELECT COUNT(*) FROM biz_annual_review_import WHERE expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN DATE_FORMAT(CURDATE(),'%Y-%m-01') AND LAST_DAY(CURDATE())"));
        data.put("bodyList", jdbcTemplate.queryForList("SELECT body AS name, COUNT(*) AS count FROM biz_annual_review_import WHERE body IS NOT NULL AND body<>'' GROUP BY body ORDER BY count DESC LIMIT 20"));
        return ApiResponse.ok(data);
    }

    @DeleteMapping("/rows")
    @Transactional
    public ApiResponse<Object> deleteRows(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        List<Long> ids = extractLongIds(body.get("ids"));
        if (ids.isEmpty()) return ApiResponse.badRequest("Please select records");
        Map<String, Object> admin = consumeVerifyToken(val(body, "confirmToken"), "annual-review-batch-delete", "ANNUAL_REVIEW", ids, user, request);
        String backupBatchId = backupRows(ids, "ANNUAL_REVIEW_DELETE", user, admin);
        String placeholders = String.join(",", ids.stream().map(i -> "?").toArray(String[]::new));
        int deleted = jdbcTemplate.update("DELETE FROM biz_annual_review_import WHERE id IN (" + placeholders + ")", ids.toArray());
        auditLog("ANNUAL_REVIEW_BATCH_DELETE", "ANNUAL_REVIEW", ids, backupBatchId, user, admin, "batch delete annual review " + deleted, "SUCCESS", null, request);
        return ApiResponse.ok(Map.of("deleted", deleted, "backupBatchId", backupBatchId));
    }

    @PostMapping("/dedup")
    public ApiResponse<Map<String, Object>> dedup() {
        int deleted = jdbcTemplate.update("""
            DELETE t1 FROM biz_annual_review_import t1
            INNER JOIN biz_annual_review_import t2 ON t1.id > t2.id
            AND IFNULL(t1.company,'') = IFNULL(t2.company,'')
            AND IFNULL(t1.standard,'') = IFNULL(t2.standard,'')
            AND IFNULL(t1.subject,'') = IFNULL(t2.subject,'')
            AND IFNULL(t1.expiry_date,'') = IFNULL(t2.expiry_date,'')
            AND IFNULL(t1.review_action,'') = IFNULL(t2.review_action,'')
            AND IFNULL(t1.contact,'') = IFNULL(t2.contact,'')
            AND IFNULL(t1.phone,'') = IFNULL(t2.phone,'')
            AND IFNULL(t1.content,'') = IFNULL(t2.content,'')
            AND IFNULL(t1.body,'') = IFNULL(t2.body,'')
            AND IFNULL(t1.remark,'') = IFNULL(t2.remark,'')
            AND IFNULL(t1.review_status,'') = IFNULL(t2.review_status,'')
            """);
        return ApiResponse.ok(Map.of("deleted", deleted, "message", deleted > 0 ? "deleted " + deleted : "no duplicates"));
    }

    @GetMapping("/export")
    public void exportExcel(HttpServletResponse response) throws Exception {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("SELECT * FROM biz_annual_review_import ORDER BY id ASC");
        Workbook wb = WorkbookFactory.create(true);
        Sheet sheet = wb.createSheet("annual-review");
        String[] cols = {"Seq", "Company", "Standard", "Subject", "ExpiryDate", "ReviewAction", "Contact", "Phone", "Content", "Body", "Remark", "ReviewStatus", "Source"};
        Row header = sheet.createRow(0);
        for (int i = 0; i < cols.length; i++) header.createCell(i).setCellValue(cols[i]);
        int rowIdx = 1;
        for (Map<String, Object> r : rows) {
            Row row = sheet.createRow(rowIdx++);
            String[] keys = {"seq","company","standard","subject","expiry_date","review_action","contact","phone","content","body","remark","review_status","sheet_name"};
            for (int i = 0; i < keys.length; i++) row.createCell(i).setCellValue(str(r, keys[i]));
        }
        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition", "attachment; filename*=UTF-8''" + URLEncoder.encode("annual-review.xlsx", "UTF-8"));
        try (OutputStream out = response.getOutputStream()) { wb.write(out); }
        wb.close();
    }

    @PutMapping("/rows")
    @Transactional
    public ApiResponse<Object> updateRows(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        List<Long> ids = extractLongIds(body.get("ids"));
        if (ids.isEmpty()) return ApiResponse.badRequest("Please select records");
        String status = val(body, "reviewStatus"), action = val(body, "reviewAction"), remark = val(body, "remark");
        List<String> sets = new ArrayList<>(); List<Object> params = new ArrayList<>();
        if (!status.isBlank()) { sets.add("review_status=?"); params.add(status); }
        if (!action.isBlank()) { sets.add("review_action=?"); params.add(action); }
        if (!remark.isBlank()) { sets.add("remark=CONCAT(IFNULL(remark,''), '；', ?)"); params.add(remark); }
        if (sets.isEmpty()) return ApiResponse.badRequest("No fields to update");
        Map<String, Object> admin = consumeVerifyToken(val(body, "confirmToken"), "annual-review-batch-update", "ANNUAL_REVIEW", ids, user, request);
        String backupBatchId = backupRows(ids, "ANNUAL_REVIEW_UPDATE", user, admin);
        String placeholders = String.join(",", ids.stream().map(i -> "?").toArray(String[]::new));
        params.addAll(ids);
        int updated = jdbcTemplate.update("UPDATE biz_annual_review_import SET " + String.join(",", sets) + " WHERE id IN (" + placeholders + ")", params.toArray());
        auditLog("ANNUAL_REVIEW_BATCH_UPDATE", "ANNUAL_REVIEW", ids, backupBatchId, user, admin, "batch update annual review " + updated, "SUCCESS", null, request);
        return ApiResponse.ok(Map.of("updated", updated, "backupBatchId", backupBatchId));
    }

    @PutMapping("/rows/{id}/remark")
    public ApiResponse<Object> updateRemark(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        jdbcTemplate.update("UPDATE biz_annual_review_import SET remark=? WHERE id=?", val(body, "remark"), id);
        return ApiResponse.ok(Map.of("id", id));
    }

    private void appendFilter(StringBuilder where, String filter) {
        if (filter == null || filter.isBlank() || "all".equals(filter)) return;
        switch (filter) {
            case "within60" -> where.append("AND expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY) ");
            case "within30" -> where.append("AND expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY) ");
            case "within15" -> where.append("AND expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 15 DAY) ");
            case "overdue" -> where.append("AND ((expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') < CURDATE()) OR review_status IN ('暂停','撤销','失效')) ");
            case "handled" -> where.append("AND review_status IN ('已对接','已审核','已申报','年审完成') ");
            case "recert" -> where.append("AND (review_action LIKE '%再%' OR subject LIKE '%再%') ");
            case "monthFocus" -> where.append("AND expiry_date<>'' AND STR_TO_DATE(expiry_date,'%Y.%m.%d') BETWEEN DATE_FORMAT(CURDATE(),'%Y-%m-01') AND LAST_DAY(CURDATE()) ");
        }
    }

    private Map<String, Object> consumeVerifyToken(String token, String operationType, String targetType, List<Long> ids, Map<String, Object> user, HttpServletRequest request) {
        if (token == null || token.isBlank()) throw new IllegalArgumentException("Admin verification required");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select * from admin_verify_tokens
                where token=? and used=0 and expires_at > now()
                  and operator_id=? and operation_type=? and target_type=? and target_ids_hash=?
                """, token, user.get("id"), operationType, targetType, idsHash(ids));
        if (rows.isEmpty()) throw new IllegalArgumentException("Admin verification expired or mismatched");
        Map<String, Object> row = rows.get(0);
        jdbcTemplate.update("update admin_verify_tokens set used=1 where token=?", token);
        Map<String, Object> admin = new LinkedHashMap<>();
        admin.put("id", row.get("admin_id")); admin.put("real_name", row.get("admin_name"));
        return admin;
    }

    private String backupRows(List<Long> ids, String reason, Map<String, Object> user, Map<String, Object> admin) {
        String batchId = "BAK-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 4).toUpperCase(Locale.ROOT);
        for (Long id : ids) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from biz_annual_review_import where id=?", id);
            if (rows.isEmpty()) continue;
            Map<String, Object> row = rows.get(0);
            String data = jsonValue(row);
            jdbcTemplate.update("""
                    insert into report_backups(backup_batch_id, report_id, report_data, report_name, backup_reason, operator_id, operator_name, admin_id, admin_name, data_size, target_type)
                    values(?,?,?,?,?,?,?,?,?,?,?)
                    """, batchId, id, data, str(row, "company"), reason, user.get("id"), user.get("real_name"), admin.get("id"), admin.get("real_name"), data.getBytes(StandardCharsets.UTF_8).length, "ANNUAL_REVIEW");
        }
        return batchId;
    }

    private void auditLog(String action, String targetType, List<Long> ids, String backupBatchId, Map<String, Object> user, Map<String, Object> admin, String summary, String result, String errorMessage, HttpServletRequest request) {
        try {
            jdbcTemplate.update("""
                    insert into sys_audit_log(action,target_type,target_ids,backup_batch_id,operator_id,operator_name,admin_id,admin_name,summary,result,error_message,ip_address,user_agent)
                    values(?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """, action, targetType, jsonValue(ids), backupBatchId, user.get("id"), user.get("real_name"), admin == null ? null : admin.get("id"), admin == null ? null : admin.get("real_name"), summary, result, errorMessage, clientIp(request), request.getHeader("User-Agent"));
        } catch (Exception ignored) {}
    }

    private int findHeaderRow(Sheet sheet) {
        for (int i = 0; i <= Math.min(sheet.getLastRowNum(), 8); i++) if (!headerMap(sheet.getRow(i)).isEmpty()) return i;
        return -1;
    }

    private Map<String, Integer> headerMap(Row row) {
        Map<String, Integer> map = new HashMap<>();
        if (row == null) return map;
        for (Cell c : row) {
            String key = normalizeHeader(text(c));
            if (!key.isBlank()) map.put(key, c.getColumnIndex());
        }
        return map;
    }

    private String first(Row row, Map<String, Integer> columns, int fallbackIndex, String... names) {
        boolean headerFound = false;
        for (String name : names) {
            Integer idx = columns.get(normalizeHeader(name));
            if (idx != null) {
                headerFound = true;
                String value = text(row.getCell(idx));
                if (!value.isBlank()) return value;
            }
        }
        if (headerFound) return "";
        return fallbackIndex >= 0 ? text(row.getCell(fallbackIndex)) : "";
    }

    private String normalizeHeader(String value) { return value == null ? "" : value.replaceAll("[\\s\\n\\r()（）:：]", "").toLowerCase(Locale.ROOT); }
    private String text(Cell cell) { return cell == null ? "" : dataFormatter.formatCellValue(cell).replace('\u00a0', ' ').trim(); }
    private String normalizeDate(String raw) { return raw == null ? "" : raw.replace("/", ".").replace("-", ".").trim(); }
    private String cleanCompanyName(String name) { return name == null ? "" : name.replaceAll("[（(].*?[）)]$", "").trim(); }
    private String inferStatus(String remark, String action) { String v = (remark == null ? "" : remark) + (action == null ? "" : action); if (v.contains("撤销")) return "撤销"; if (v.contains("暂停")) return "暂停"; if (v.contains("失效")) return "失效"; if (v.contains("已审核")) return "已审核"; if (v.contains("已申报")) return "已申报"; return "待对接"; }

    private boolean existsIdentical(String company, String standard, String subject, String expiryDate, String reviewAction, String contact, String phone, String content, String body, String remark, String reviewStatus) {
        Long count = jdbcTemplate.queryForObject("""
            SELECT COUNT(*) FROM biz_annual_review_import WHERE IFNULL(company,'')=? AND IFNULL(standard,'')=? AND IFNULL(subject,'')=?
            AND IFNULL(expiry_date,'')=? AND IFNULL(review_action,'')=? AND IFNULL(contact,'')=? AND IFNULL(phone,'')=?
            AND IFNULL(content,'')=? AND IFNULL(body,'')=? AND IFNULL(remark,'')=? AND IFNULL(review_status,'')=?
            """, Long.class, nz(company), nz(standard), nz(subject), nz(expiryDate), nz(reviewAction), nz(contact), nz(phone), nz(content), nz(body), nz(remark), nz(reviewStatus));
        return count != null && count > 0;
    }

    private Long count(String sql) { Long v = jdbcTemplate.queryForObject(sql, Long.class); return v == null ? 0L : v; }
    private String str(Map<String, Object> r, String key) { Object v = r.get(key); return v == null ? "" : String.valueOf(v); }
    private String nz(String v) { return v == null ? "" : v; }
    private String val(Map<String, Object> body, String key) { Object v = body == null ? null : body.get(key); return v == null ? "" : String.valueOf(v); }
    private String jsonValue(Object value) { try { return objectMapper.writeValueAsString(value); } catch (Exception e) { return "[]"; } }

    private List<Long> extractLongIds(Object value) {
        List<Long> result = new ArrayList<>();
        if (value instanceof List<?> list) for (Object item : list) try { result.add(Long.parseLong(String.valueOf(item))); } catch (Exception ignored) {}
        return result;
    }

    private String idsHash(List<Long> ids) {
        try {
            List<Long> sorted = new ArrayList<>(ids); sorted.sort(Long::compareTo);
            byte[] bytes = MessageDigest.getInstance("SHA-256").digest(sorted.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(); for (byte b : bytes) sb.append(String.format("%02x", b)); return sb.toString();
        } catch (Exception e) { return ""; }
    }

    private String clientIp(HttpServletRequest request) { String f = request.getHeader("X-Forwarded-For"); return f != null && !f.isBlank() ? f.split(",")[0].trim() : request.getRemoteAddr(); }

    private void addColumn(String table, String column, String definition) {
        try {
            Long count = jdbcTemplate.queryForObject("select count(*) from information_schema.columns where table_schema=database() and table_name=? and column_name=?", Long.class, table, column);
            if (count == null || count == 0) jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        } catch (Exception ignored) {}
    }

    private static class ImportStat {
        int inserted, skipped;
        Map<String, Object> toMap() { Map<String, Object> m = new LinkedHashMap<>(); m.put("total", inserted + skipped); m.put("inserted", inserted); m.put("updated", 0); m.put("skipped", skipped); m.put("message", "import finished"); return m; }
    }
}
