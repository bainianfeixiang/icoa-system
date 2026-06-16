package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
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
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.HashMap;
import java.util.Optional;

@RestController
@RequestMapping("/api/certifications")
public class CertificationController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;
    private final DataFormatter dataFormatter = new DataFormatter(Locale.CHINA);

    public CertificationController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumnIfMissing("certification_subject", "varchar(200) default null");
        addColumnIfMissing("customer_contact", "varchar(100) default null");
        addColumnIfMissing("customer_phone", "varchar(100) default null");
        addColumnIfMissing("annual_source_seq", "varchar(64) default null");
        addColumnIfMissing("review_action", "varchar(100) default null");
        addColumnIfMissing("certification_content", "text default null");
        addColumnIfMissing("review_status", "varchar(32) default null");
        addColumnIfMissing("review_year", "int default null");
        addColumnIfMissing("source_sheet", "varchar(100) default null");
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

    @GetMapping("/annual-review/summary")
    public ApiResponse<Map<String, Object>> annualReviewSummary(HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", count("select count(*) from biz_certification where deleted=0 and " + scope));
        data.put("within60", count("select count(*) from biz_certification where deleted=0 and " + scope + " and next_review_date is not null and next_review_date between curdate() and date_add(curdate(), interval 60 day)"));
        data.put("risk", count("select count(*) from biz_certification where deleted=0 and " + scope + " and (next_review_date < curdate() or review_status in ('暂停','撤销','失效') or remark like '%撤销%' or remark like '%暂停%' or remark like '%失效%')"));
        data.put("handled", count("select count(*) from biz_certification where deleted=0 and " + scope + " and review_status in ('已对接','已审核','已申报','年审完成')"));
        data.put("recert", count("select count(*) from biz_certification where deleted=0 and " + scope + " and (review_action like '%再认证%' or annual_review_plan like '%再认证%')"));
        data.put("monthFocus", count("select count(*) from biz_certification where deleted=0 and " + scope + " and next_review_date is not null and year(next_review_date)=year(curdate()) and month(next_review_date)=month(curdate())"));
        data.put("monthRows", rows("""
                select concat(month(next_review_date),'月') name, count(*) count
                from biz_certification
                where deleted=0 and %s and next_review_date is not null
                group by month(next_review_date)
                order by month(next_review_date)
                """.formatted(scope)));
        data.put("standardRows", rows("""
                select ifnull(nullif(certification_standard,''),'未填写') name, count(*) count
                from biz_certification
                where deleted=0 and %s
                group by ifnull(nullif(certification_standard,''),'未填写')
                order by count(*) desc
                limit 8
                """.formatted(scope)));
        data.put("statusRows", rows("""
                select ifnull(nullif(review_status,''), ifnull(nullif(status,''),'待对接')) name, count(*) count
                from biz_certification
                where deleted=0 and %s
                group by ifnull(nullif(review_status,''), ifnull(nullif(status,''),'待对接'))
                order by count(*) desc
                limit 8
                """.formatted(scope)));
        data.put("bodyRows", rows("""
                select ifnull(nullif(certification_body,''),'未填写') name, count(*) count
                from biz_certification
                where deleted=0 and %s
                group by ifnull(nullif(certification_body,''),'未填写')
                order by count(*) desc
                limit 8
                """.formatted(scope)));
        return ApiResponse.ok(data);
    }

    @PostMapping("/annual-review/import")
    public ApiResponse<Map<String, Object>> importAnnualReview(@RequestParam("file") MultipartFile file, HttpServletRequest request) throws Exception {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请上传年审台账 Excel 文件");
        String filename = Optional.ofNullable(file.getOriginalFilename()).orElse("").toLowerCase(Locale.ROOT);
        if (!filename.endsWith(".xlsx") && !filename.endsWith(".xls")) throw new IllegalArgumentException("仅支持 xls、xlsx 文件");
        Map<String, Object> user = dataScopeService.currentUser(request);
        ImportStat stat = new ImportStat();
        try (InputStream in = file.getInputStream(); Workbook workbook = WorkbookFactory.create(in)) {
            for (int i = 0; i < workbook.getNumberOfSheets(); i++) {
                Sheet sheet = workbook.getSheetAt(i);
                importAnnualSheet(sheet, user, stat);
            }
        }
        return ApiResponse.ok(stat.toMap());
    }

    @PostMapping("/annual-review/dedup")
    public ApiResponse<Map<String, Object>> dedupAnnualReview() {
        int deleted = jdbcTemplate.update("""
            DELETE t1 FROM biz_certification t1
            INNER JOIN biz_certification t2
            ON t1.id > t2.id
            AND t1.deleted = 0 AND t2.deleted = 0
            AND IFNULL(t1.certified_company,'') = IFNULL(t2.certified_company,'')
            AND IFNULL(t1.certification_standard,'') = IFNULL(t2.certification_standard,'')
            AND IFNULL(t1.certification_subject,'') = IFNULL(t2.certification_subject,'')
            AND IFNULL(t1.expiry_date,'') = IFNULL(t2.expiry_date,'')
            AND IFNULL(t1.review_action,'') = IFNULL(t2.review_action,'')
            AND IFNULL(t1.customer_contact,'') = IFNULL(t2.customer_contact,'')
            AND IFNULL(t1.customer_phone,'') = IFNULL(t2.customer_phone,'')
            AND IFNULL(t1.certification_content,'') = IFNULL(t2.certification_content,'')
            AND IFNULL(t1.certification_body,'') = IFNULL(t2.certification_body,'')
            AND IFNULL(t1.remark,'') = IFNULL(t2.remark,'')
            AND IFNULL(t1.review_status,'') = IFNULL(t2.review_status,'')
            """);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("deleted", deleted);
        result.put("message", deleted > 0 ? "已删除 " + deleted + " 条重复记录" : "没有发现重复数据");
        return ApiResponse.ok(result);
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
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "", true);
        // 读取现有记录，未传入的字段保留原值
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_certification where id=? and deleted=0 and (" + scope + ")", id);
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
                val(c, "certifiedCompany", str(existing, "certified_company")),
                val(c, "certificationBody", str(existing, "certification_body")),
                val(c, "certificationSubject", str(existing, "certification_subject")),
                val(c, "certificationStandard", str(existing, "certification_standard")),
                val(c, "customerContact", str(existing, "customer_contact")),
                val(c, "customerPhone", str(existing, "customer_phone")),
                val(c, "certificateNo", str(existing, "certificate_no")),
                number(c.get("certPrice")), number(c.get("purchasePrice")), number(c.get("netSalesAmount")),
                emptyToNull(c.get("initialAuditDate")), emptyToNull(c.get("issueDate")), emptyToNull(c.get("expiryDate")),
                val(c, "annualReviewPlan", str(existing, "annual_review_plan")),
                emptyToNull(c.get("nextReviewDate")),
                val(c, "status", str(existing, "status")),
                val(c, "ownerName", str(existing, "owner_name")),
                val(c, "remark", str(existing, "remark")), id);
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!authService.isSystemAdmin(user)) return ApiResponse.forbidden("仅系统管理员可删除体系认证记录");
        String scope = dataScopeService.scopeCondition(user, "", true);
        int updated = jdbcTemplate.update("update biz_certification set deleted=1 where id=? and deleted=0 and " + scope, id);
        if (updated == 0) {
            return ApiResponse.forbidden("该认证记录不存在，或当前账号无权删除");
        }
        return ApiResponse.ok(null);
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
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

    private void importAnnualSheet(Sheet sheet, Map<String, Object> user, ImportStat stat) {
        String sheetName = sheet.getSheetName();
        int headerRow = findAnnualHeaderRow(sheet);
        if (headerRow >= 0) {
            Map<String, Integer> columns = headerMap(sheet.getRow(headerRow));
            for (int r = headerRow + 1; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                String company = cleanCompanyName(first(row, columns, "公司名称", "公司名称黄色已对接绿色已审核", "公司名称黄色已对接绿色已申报"));
                if (company.isBlank()) {
                    stat.skipped++;
                    continue;
                }
                AnnualRow item = new AnnualRow();
                item.seq = first(row, columns, "序号");
                item.company = company;
                item.standard = first(row, columns, "认证标准");
                item.subject = first(row, columns, "认证类型");
                item.expiryDate = parseAnnualDate(cell(row, columns.get("证书有效期")), sheetName);
                item.reviewAction = first(row, columns, "该进行");
                item.contact = first(row, columns, "联系人");
                item.phone = first(row, columns, "电话");
                item.content = first(row, columns, "认证内容");
                item.body = first(row, columns, "认证机构");
                item.remark = first(row, columns, "备注");
                item.status = inferStatus(item.remark, cell(row, columns.get("公司名称")));
                item.sheetName = sheetName;
                if (existsIdenticalCert(item)) { stat.skipped++; continue; }
                saveAnnualRow(item, user, stat);
            }
            return;
        }
        if (sheetName.matches("\\d{1,2}月份")) {
            for (int r = 0; r <= sheet.getLastRowNum(); r++) {
                Row row = sheet.getRow(r);
                if (row == null) continue;
                String company = cleanCompanyName(text(row.getCell(0)));
                if (company.isBlank()) {
                    stat.skipped++;
                    continue;
                }
                AnnualRow item = new AnnualRow();
                item.company = company;
                item.standard = text(row.getCell(1));
                item.expiryDate = parseAnnualDate(row.getCell(2), sheetName);
                item.body = text(row.getCell(3));
                item.reviewAction = text(row.getCell(4));
                item.status = inferStatus(item.reviewAction, row.getCell(0));
                item.sheetName = sheetName;
                if (existsIdenticalCert(item)) { stat.skipped++; continue; }
                saveAnnualRow(item, user, stat);
            }
        }
    }

    private void saveAnnualRow(AnnualRow item, Map<String, Object> user, ImportStat stat) {
        stat.total++;
        try {
            Long existing = jdbcTemplate.queryForObject("""
                    select id from biz_certification
                    where deleted=0 and certified_company=? and ifnull(certification_standard,'')=? and ifnull(certification_body,'')=?
                    order by id desc limit 1
                    """, Long.class, item.company, item.standard, item.body);
            updateAnnualRow(existing, item);
            stat.updated++;
        } catch (Exception notFound) {
            String no = "C" + System.currentTimeMillis() + String.format("%03d", stat.total % 1000);
            jdbcTemplate.update("""
                    insert into biz_certification(
                      cert_no, certified_company, certification_body, certification_subject, certification_standard,
                      customer_contact, customer_phone, expiry_date, annual_review_plan, next_review_date, status, owner_name, remark,
                      annual_source_seq, review_action, certification_content, review_status, review_year, source_sheet, created_by, created_by_name
                    ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,
                    no, item.company, item.body, item.subject, item.standard, item.contact, item.phone, item.expiryDate,
                    item.reviewAction, item.expiryDate, item.status, dataScopeService.currentRealName(user), item.remark,
                    item.seq, item.reviewAction, item.content, item.status, item.expiryDate == null ? null : item.expiryDate.getYear(),
                    item.sheetName, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
            stat.inserted++;
        }
    }

    private void updateAnnualRow(Long id, AnnualRow item) {
        jdbcTemplate.update("""
                update biz_certification set certification_body=?, certification_subject=?, certification_standard=?,
                  customer_contact=coalesce(nullif(?,''), customer_contact),
                  customer_phone=coalesce(nullif(?,''), customer_phone),
                  expiry_date=coalesce(?, expiry_date), annual_review_plan=?, next_review_date=coalesce(?, next_review_date),
                  remark=?, annual_source_seq=?, review_action=?, certification_content=?, review_status=?,
                  review_year=?, source_sheet=?
                where id=?
                """, item.body, item.subject, item.standard, item.contact, item.phone, item.expiryDate,
                item.reviewAction, item.expiryDate, item.remark, item.seq, item.reviewAction, item.content,
                item.status, item.expiryDate == null ? null : item.expiryDate.getYear(), item.sheetName, id);
    }

    private int findAnnualHeaderRow(Sheet sheet) {
        for (int i = 0; i <= Math.min(sheet.getLastRowNum(), 8); i++) {
            Map<String, Integer> map = headerMap(sheet.getRow(i));
            if (map.containsKey("公司名称") || map.keySet().stream().anyMatch(k -> k.startsWith("公司名称"))) return i;
        }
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

    private String normalizeHeader(String value) {
        return value.replaceAll("[\\s\\n\\r（）()，,、]", "");
    }

    private String first(Row row, Map<String, Integer> columns, String... names) {
        for (String name : names) {
            Integer idx = columns.get(normalizeHeader(name));
            String value = text(cell(row, idx));
            if (!value.isBlank()) return value;
        }
        return "";
    }

    private Cell cell(Row row, Integer index) {
        return row == null || index == null ? null : row.getCell(index);
    }

    private String text(Cell cell) {
        if (cell == null) return "";
        return dataFormatter.formatCellValue(cell).replace('\u00a0', ' ').trim();
    }

    private LocalDate parseAnnualDate(Cell cell, String sheetName) {
        if (cell == null) return null;
        try {
            if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
                LocalDate date = cell.getDateCellValue().toInstant().atZone(ZoneId.systemDefault()).toLocalDate();
                if (date.getYear() <= 1901) {
                    int year = sheetName.contains("2024") ? 2024 : LocalDate.now().getYear();
                    return LocalDate.of(year, date.getMonthValue(), date.getDayOfMonth());
                }
                return date;
            }
        } catch (Exception ignored) {
        }
        String raw = text(cell);
        if (raw.isBlank()) return null;
        raw = raw.replace("年", ".").replace("月", ".").replace("日", "").replace("/", ".").replace("-", ".");
        try {
            String[] parts = raw.split("\\.");
            if (parts.length >= 3) {
                return LocalDate.of(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
            }
            if (parts.length == 2) {
                int year = sheetName.contains("2024") ? 2024 : LocalDate.now().getYear();
                return LocalDate.of(year, Integer.parseInt(parts[0]), Integer.parseInt(parts[1]));
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String inferStatus(String remark, Cell companyCell) {
        String text = String.valueOf(remark == null ? "" : remark);
        if (text.contains("撤销")) return "撤销";
        if (text.contains("暂停")) return "暂停";
        if (text.contains("失效")) return "失效";
        if (text.contains("已审核")) return "已审核";
        if (text.contains("已申报")) return "已申报";
        try {
            CellStyle style = companyCell == null ? null : companyCell.getCellStyle();
            if (style != null && style.getFillPattern() != FillPatternType.NO_FILL) {
                short color = style.getFillForegroundColor();
                if (color == 17 || color == 57 || color == 50) return "已审核";
                if (color == 13 || color == 43 || color == 44) return "已对接";
            }
        } catch (Exception ignored) {
        }
        return "待对接";
    }

    private String cleanCompanyName(String name) {
        if (name == null || name.isBlank()) return name;
        return name.replaceAll("[（(](?:含|不含)[^）)]*[）)]$", "").trim();
    }

    private boolean existsIdenticalCert(AnnualRow item) {
        Long count = jdbcTemplate.queryForObject("""
            SELECT COUNT(*) FROM biz_certification
            WHERE deleted = 0
            AND IFNULL(certified_company,'') = ? AND IFNULL(certification_standard,'') = ?
            AND IFNULL(certification_subject,'') = ? AND IFNULL(expiry_date,'') = ?
            AND IFNULL(review_action,'') = ? AND IFNULL(customer_contact,'') = ?
            AND IFNULL(customer_phone,'') = ? AND IFNULL(certification_content,'') = ?
            AND IFNULL(certification_body,'') = ? AND IFNULL(remark,'') = ?
            AND IFNULL(review_status,'') = ?
            """, Long.class,
            item.company == null ? "" : item.company,
            item.standard == null ? "" : item.standard,
            item.subject == null ? "" : item.subject,
            item.expiryDate == null ? "" : String.valueOf(item.expiryDate),
            item.reviewAction == null ? "" : item.reviewAction,
            item.contact == null ? "" : item.contact,
            item.phone == null ? "" : item.phone,
            item.content == null ? "" : item.content,
            item.body == null ? "" : item.body,
            item.remark == null ? "" : item.remark,
            item.status == null ? "" : item.status);
        return count != null && count > 0;
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private List<Map<String, Object>> rows(String sql) {
        return jdbcTemplate.queryForList(sql);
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

    private static class AnnualRow {
        String seq;
        String company;
        String standard;
        String subject;
        LocalDate expiryDate;
        String reviewAction;
        String contact;
        String phone;
        String content;
        String body;
        String remark;
        String status;
        String sheetName;
    }

    private static class ImportStat {
        int total;
        int inserted;
        int updated;
        int skipped;

        Map<String, Object> toMap() {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("total", total);
            data.put("inserted", inserted);
            data.put("updated", updated);
            data.put("skipped", skipped);
            data.put("message", "导入完成：识别 " + total + "，新增 " + inserted + "，更新 " + updated + "，跳过 " + skipped);
            return data;
        }
    }
}
