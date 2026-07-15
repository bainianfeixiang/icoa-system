package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.QuotationPdfService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.DependsOn;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@RestController
@DependsOn("quotationController")
@RequestMapping("/api/quotations")
public class QuotationWorkflowController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;
    private final QuotationPdfService pdfService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public QuotationWorkflowController(JdbcTemplate jdbcTemplate,
                                       DataScopeService dataScopeService,
                                       AuthService authService,
                                       QuotationPdfService pdfService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
        this.pdfService = pdfService;
    }

    @PostConstruct
    public void ensureWorkflowSchema() {
        ensureColumn("source_quotation_id", "bigint default null");
        ensureColumn("approved_by", "bigint default null");
        ensureColumn("approved_by_name", "varchar(100) default null");
        ensureColumn("approved_at", "datetime default null");
        ensureColumn("rejected_by", "bigint default null");
        ensureColumn("rejected_by_name", "varchar(100) default null");
        ensureColumn("rejected_at", "datetime default null");
        ensureColumn("reject_reason", "varchar(1000) default null");
        ensureColumn("formal_file_path", "varchar(500) default null");
        ensureColumn("formal_file_hash", "varchar(64) default null");
        ensureColumn("formal_file_size", "bigint default null");
        ensureColumn("formal_generated_at", "datetime default null");
        ensureColumn("sent_at", "datetime default null");
        ensureColumn("accepted_at", "datetime default null");
        ensureColumn("voided_at", "datetime default null");
        ensureColumn("void_reason", "varchar(1000) default null");
        ensureColumn("invoice_type", "varchar(20) default null");
        ensureColumn("seal_position_x", "decimal(6,3) not null default 78.000");
        ensureColumn("seal_position_y", "decimal(6,3) not null default 82.000");
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values('quotations:approve','报价单审批','button','quotations:view',null,72,'enabled')
                """);
        for (String role : List.of("system_admin", "super_admin", "operation_manager", "admin", "sales_manager")) {
            jdbcTemplate.update("""
                    insert ignore into sys_role_permission(role_code, perm_code)
                    select ?, perm_code from sys_permission where perm_code='quotations:approve'
                    """, role);
        }
    }

    @PostMapping("/{id}/approve")
    @Transactional
    public ApiResponse<Object> approve(@PathVariable Long id, HttpServletRequest request) throws Exception {
        requireApprovePermission(request);
        Map<String, Object> quote = requireQuoteForUpdate(id, request);
        requireStatus(quote, "待审批", "仅待审批报价单可以通过");
        if (quote.get("seal_id") == null) throw new IllegalArgumentException("正式报价必须选择电子印章");
        Map<String, Object> seal = requireSeal(Long.valueOf(String.valueOf(quote.get("seal_id"))));
        Path sealPath = secureStoredPath(String.valueOf(seal.get("file_path")));
        if (!Files.isRegularFile(sealPath)) throw new IllegalArgumentException("电子印章文件不存在，请重新上传");

        List<Map<String, Object>> items = jdbcTemplate.queryForList(
                "select * from biz_quotation_item where quotation_id=? order by sort_no,id", id);
        Map<String, Object> company = company(Long.valueOf(String.valueOf(quote.get("company_id"))));
        Map<String, Object> user = currentUser(request);
        String quoteNo = String.valueOf(quote.get("quote_no"));
        int version = Integer.parseInt(String.valueOf(quote.getOrDefault("version_no", 1)));
        Path target = Path.of(uploadDir, "quotation-formal", String.valueOf(LocalDate.now().getYear()),
                quoteNo.replaceAll("[^A-Za-z0-9_-]", "_") + "-V" + version + ".pdf").normalize();
        if (!target.startsWith(Path.of(uploadDir).normalize())) throw new IllegalArgumentException("正式文件路径不合法");

        try {
            QuotationPdfService.GeneratedFile generated = pdfService.generate(
                    quote, items, company, sealPath, String.valueOf(user.get("real_name")), target);
            jdbcTemplate.update("""
                    update biz_quotation set status='已通过', approved_by=?, approved_by_name=?, approved_at=now(),
                      rejected_by=null, rejected_by_name=null, rejected_at=null, reject_reason=null,
                      formal_file_path=?, formal_file_hash=?, formal_file_size=?, formal_generated_at=now()
                    where id=? and deleted=0 and status='待审批'
                    """, user.get("id"), user.get("real_name"), generated.path().toString(),
                    generated.sha256(), generated.size(), id);
            audit(id, "APPROVE", "审批通过并生成正式PDF，SHA-256=" + generated.sha256(), user);
            return ApiResponse.ok(Map.of("fileHash", generated.sha256(), "fileSize", generated.size()));
        } catch (Exception error) {
            Files.deleteIfExists(target);
            throw error;
        }
    }

    @PostMapping("/{id}/reject")
    @Transactional
    public ApiResponse<Object> reject(@PathVariable Long id, @RequestBody Map<String, Object> payload,
                                      HttpServletRequest request) {
        requireApprovePermission(request);
        Map<String, Object> quote = requireQuote(id, request);
        requireStatus(quote, "待审批", "仅待审批报价单可以驳回");
        String reason = requiredText(payload, "reason", "请填写驳回原因");
        Map<String, Object> user = currentUser(request);
        jdbcTemplate.update("""
                update biz_quotation set status='已驳回', rejected_by=?, rejected_by_name=?, rejected_at=now(),
                  reject_reason=? where id=? and deleted=0 and status='待审批'
                """, user.get("id"), user.get("real_name"), reason, id);
        audit(id, "REJECT", "审批驳回：" + reason, user);
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/copy")
    @Transactional
    public ApiResponse<Object> copyVersion(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> source = requireQuote(id, request);
        if ("草稿".equals(String.valueOf(source.get("status")))) {
            throw new IllegalArgumentException("草稿可直接编辑，无需复制版本");
        }
        Map<String, Object> user = currentUser(request);
        String quoteNo = nextQuoteNo();
        jdbcTemplate.update("""
                insert into biz_quotation(quote_no, opportunity_id, company_id, company_name, customer_name, contact_name,
                  quote_date, valid_days, invoice_type, payment_terms, service_cycle, notes, subtotal, tax_amount, total_amount,
                  status, seal_id, seal_name, seal_position_x, seal_position_y, version_no, source_quotation_id, owner_id, owner_name)
                select ?, opportunity_id, company_id, company_name, customer_name, contact_name,
                  curdate(), valid_days, invoice_type, payment_terms, service_cycle, notes, subtotal, tax_amount, total_amount,
                  '草稿', seal_id, seal_name, seal_position_x, seal_position_y, version_no+1, id, ?, ?
                from biz_quotation where id=? and deleted=0
                """, quoteNo, user.get("id"), user.get("real_name"), id);
        Long newId = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        jdbcTemplate.update("""
                insert into biz_quotation_item(quotation_id,item_name,specification,quantity,unit_name,unit_price,tax_rate,amount,sort_no)
                select ?,item_name,specification,quantity,unit_name,unit_price,tax_rate,amount,sort_no
                from biz_quotation_item where quotation_id=? order by sort_no,id
                """, newId, id);
        audit(id, "COPY_SOURCE", "复制生成新版本 " + quoteNo, user);
        audit(newId, "COPY_VERSION", "由报价单 " + source.get("quote_no") + " 复制", user);
        return ApiResponse.ok(Map.of("id", newId, "quoteNo", quoteNo,
                "versionNo", Integer.parseInt(String.valueOf(source.getOrDefault("version_no", 1))) + 1));
    }

    @PostMapping("/{id}/mark-sent")
    @Transactional
    public ApiResponse<Object> markSent(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> quote = requireQuote(id, request);
        requireStatus(quote, "已通过", "仅已通过报价单可以标记发送");
        jdbcTemplate.update("update biz_quotation set status='已发送', sent_at=now() where id=? and status='已通过'", id);
        audit(id, "MARK_SENT", "标记为已发送客户", currentUser(request));
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/accept")
    @Transactional
    public ApiResponse<Object> accept(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> quote = requireQuote(id, request);
        requireStatus(quote, "已发送", "仅已发送报价单可以标记客户接受");
        jdbcTemplate.update("update biz_quotation set status='客户已接受', accepted_at=now() where id=? and status='已发送'", id);
        audit(id, "ACCEPT", "客户已接受报价", currentUser(request));
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/void")
    @Transactional
    public ApiResponse<Object> voidQuote(@PathVariable Long id, @RequestBody Map<String, Object> payload,
                                         HttpServletRequest request) {
        requireApprovePermission(request);
        Map<String, Object> quote = requireQuote(id, request);
        String status = String.valueOf(quote.get("status"));
        if (!List.of("已通过", "已发送").contains(status)) {
            throw new IllegalArgumentException("仅已通过或已发送报价单可以作废");
        }
        String reason = requiredText(payload, "reason", "请填写作废原因");
        jdbcTemplate.update("""
                update biz_quotation set status='已作废', voided_at=now(), void_reason=?
                where id=? and deleted=0
                """, reason, id);
        audit(id, "VOID", "报价作废：" + reason, currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/{id}/formal")
    public ResponseEntity<FileSystemResource> downloadFormal(@PathVariable Long id, HttpServletRequest request) throws Exception {
        Map<String, Object> quote = requireQuote(id, request);
        String rawPath = String.valueOf(quote.getOrDefault("formal_file_path", ""));
        if (rawPath.isBlank() || "null".equalsIgnoreCase(rawPath)) {
            throw new IllegalArgumentException("该报价单尚未生成正式文件");
        }
        Path path = secureStoredPath(rawPath);
        if (!Files.isRegularFile(path)) throw new IllegalArgumentException("正式文件不存在");
        String fileName = String.valueOf(quote.get("quote_no")) + "-V" + quote.getOrDefault("version_no", 1) + ".pdf";
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(fileName, StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(Files.size(path))
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-File-SHA256", String.valueOf(quote.getOrDefault("formal_file_hash", "")))
                .body(new FileSystemResource(path));
    }

    @GetMapping("/{id}/audits")
    public ApiResponse<List<Map<String, Object>>> audits(@PathVariable Long id, HttpServletRequest request) {
        requireQuote(id, request);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select action_type, action_detail, operator_name, created_at
                from biz_quotation_audit where quotation_id=? order by created_at desc,id desc
                """, id));
    }

    private void ensureColumn(String name, String definition) {
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema=database() and table_name='biz_quotation' and column_name=?
                """, Integer.class, name);
        if (count == null || count == 0) {
            jdbcTemplate.execute("alter table biz_quotation add column " + name + " " + definition);
        }
    }

    private Map<String, Object> requireQuote(Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        boolean viewAll = dataScopeService.canViewAll(user);
        String scope = viewAll ? "" : " and (owner_id=? or ifnull(owner_name,'')=?)";
        List<Object> params = new java.util.ArrayList<>(List.of(id));
        if (!viewAll) {
            params.add(dataScopeService.currentUserId(user));
            params.add(dataScopeService.currentRealName(user));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from biz_quotation where id=? and deleted=0" + scope, params.toArray());
        if (rows.isEmpty()) throw new IllegalArgumentException("报价单不存在或无权访问");
        return rows.get(0);
    }

    private Map<String, Object> requireQuoteForUpdate(Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        boolean viewAll = dataScopeService.canViewAll(user);
        String scope = viewAll ? "" : " and (owner_id=? or ifnull(owner_name,'')=?)";
        List<Object> params = new java.util.ArrayList<>(List.of(id));
        if (!viewAll) {
            params.add(dataScopeService.currentUserId(user));
            params.add(dataScopeService.currentRealName(user));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from biz_quotation where id=? and deleted=0" + scope + " for update", params.toArray());
        if (rows.isEmpty()) throw new IllegalArgumentException("报价单不存在或无权访问");
        return rows.get(0);
    }

    private Map<String, Object> requireSeal(Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from biz_quotation_seal where id=? and deleted=0 and status='启用'", id);
        if (rows.isEmpty()) throw new IllegalArgumentException("电子印章不存在或已停用");
        return rows.get(0);
    }

    private Map<String, Object> company(Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select company_name, invoice_title, invoice_tax_no, invoice_address_phone, invoice_bank_account
                from biz_company_profile where id=? and deleted=0
                """, id);
        return rows.isEmpty() ? Map.of("company_name", "") : rows.get(0);
    }

    private Path secureStoredPath(String value) {
        Path base = Path.of(uploadDir).normalize();
        Path path = Path.of(value).normalize();
        if (!path.startsWith(base)) throw new IllegalArgumentException("文件路径不合法");
        return path;
    }

    private void requireStatus(Map<String, Object> quote, String expected, String message) {
        if (!expected.equals(String.valueOf(quote.get("status")))) throw new IllegalArgumentException(message);
    }

    private void requireApprovePermission(HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (!authService.isSystemAdmin(user) && !authService.permissions(user).contains("quotations:approve")) {
            throw new IllegalArgumentException("无权审批报价单");
        }
    }

    private Map<String, Object> currentUser(HttpServletRequest request) {
        return dataScopeService.currentUser(request);
    }

    private void audit(Long id, String action, String detail, Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_quotation_audit(quotation_id,action_type,action_detail,operator_id,operator_name)
                values(?,?,?,?,?)
                """, id, action, detail, user.get("id"), user.get("real_name"));
    }

    private String nextQuoteNo() {
        String prefix = "BJ" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from biz_quotation where quote_no like ?", Integer.class, prefix + "%");
        return prefix + String.format("%03d", (count == null ? 0 : count) + 1);
    }

    private String requiredText(Map<String, Object> payload, String key, String message) {
        Object value = payload == null ? null : payload.get(key);
        String text = value == null ? "" : String.valueOf(value).trim();
        if (text.isBlank()) throw new IllegalArgumentException(message);
        return text;
    }
}
