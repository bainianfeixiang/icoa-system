package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/company-info")
public class CompanyInfoController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public CompanyInfoController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_company_profile (
                  id bigint primary key auto_increment,
                  company_name varchar(200) not null,
                  short_name varchar(100) default null,
                  credit_code varchar(64) default null,
                  legal_representative varchar(100) default null,
                  registered_capital varchar(100) default null,
                  established_date date default null,
                  registered_address varchar(500) default null,
                  business_address varchar(500) default null,
                  contact_phone varchar(64) default null,
                  contact_email varchar(200) default null,
                  business_scope text default null,
                  invoice_title varchar(200) default null,
                  invoice_tax_no varchar(64) default null,
                  invoice_address_phone varchar(500) default null,
                  invoice_bank_account varchar(500) default null,
                  is_default tinyint not null default 0,
                  status varchar(32) not null default '正常',
                  remark text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  unique index uk_company_credit_active (credit_code, deleted),
                  index idx_company_name (company_name),
                  index idx_company_status (status)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_company_license (
                  id bigint primary key auto_increment,
                  company_id bigint not null,
                  license_type varchar(100) not null,
                  certificate_no varchar(100) default null,
                  issuer varchar(200) default null,
                  valid_from date default null,
                  valid_to date default null,
                  long_term tinyint not null default 0,
                  status varchar(32) not null default '有效',
                  remark varchar(1000) default null,
                  file_name varchar(255) default null,
                  file_type varchar(100) default null,
                  file_path varchar(500) default null,
                  file_size bigint default 0,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_company_license_company (company_id),
                  index idx_company_license_valid_to (valid_to)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_contract_template (
                  id bigint primary key auto_increment,
                  company_id bigint not null,
                  template_name varchar(200) not null,
                  template_category varchar(100) default null,
                  version_no varchar(64) not null default 'V1.0',
                  effective_date date default null,
                  status varchar(32) not null default '启用',
                  description varchar(1000) default null,
                  file_name varchar(255) default null,
                  file_type varchar(100) default null,
                  file_path varchar(500) default null,
                  file_size bigint default 0,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_contract_template_company (company_id),
                  index idx_contract_template_category (template_category),
                  index idx_contract_template_status (status)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_company_account (
                  id bigint primary key auto_increment,
                  company_id bigint not null,
                  account_type varchar(64) not null,
                  account_name varchar(200) not null,
                  account_value varchar(500) default null,
                  bank_name varchar(200) default null,
                  branch_name varchar(200) default null,
                  bound_phone varchar(64) default null,
                  bound_email varchar(200) default null,
                  account_purpose varchar(300) default null,
                  manager_name varchar(100) default null,
                  is_default tinyint not null default 0,
                  status varchar(32) not null default '启用',
                  remark varchar(1000) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_company_account_company (company_id),
                  index idx_company_account_type (account_type)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_company_info_audit (
                  id bigint primary key auto_increment,
                  company_id bigint default null,
                  resource_type varchar(64) not null,
                  resource_id bigint default null,
                  action_type varchar(64) not null,
                  action_detail varchar(500) default null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_company_info_audit_company (company_id),
                  index idx_company_info_audit_resource (resource_type, resource_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        seedPermissions();
    }

    private void seedPermissions() {
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('contracts:view','合同管理查看','menu',null,'GET:/api/contracts/**',72,'enabled'),
                ('contracts:write','合同管理维护','button','contracts:view','POST:/api/contracts/**;PUT:/api/contracts/**;DELETE:/api/contracts/**',73,'enabled'),
                ('companyInfo:view','公司信息查看','menu',null,'GET:/api/company-info/**',74,'enabled'),
                ('companyInfo:write','公司信息维护','button','companyInfo:view','POST:/api/company-info/**;PUT:/api/company-info/**;DELETE:/api/company-info/**',75,'enabled'),
                ('companyInfo:sensitive','公司敏感账号查看','button','companyInfo:view',null,76,'enabled')
                """);
        for (String role : List.of("system_admin", "super_admin", "operation_manager", "admin")) {
            jdbcTemplate.update("""
                    insert ignore into sys_role_permission(role_code, perm_code)
                    select ?, perm_code from sys_permission
                    where perm_code in ('contracts:view','contracts:write','companyInfo:view','companyInfo:write','companyInfo:sensitive')
                    """, role);
        }
    }

    @GetMapping("/companies")
    public ApiResponse<List<Map<String, Object>>> companies(@RequestParam(defaultValue = "") String keyword) {
        String like = "%" + keyword.trim() + "%";
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select c.*,
                  (select count(*) from biz_company_license l where l.company_id=c.id and l.deleted=0) license_count,
                  (select count(*) from biz_contract_template t where t.company_id=c.id and t.deleted=0 and t.status='启用') template_count,
                  (select count(*) from biz_company_account a where a.company_id=c.id and a.deleted=0 and a.status='启用') account_count,
                  (select count(*) from biz_company_license l where l.company_id=c.id and l.deleted=0 and l.long_term=0
                    and l.valid_to is not null and l.valid_to between curdate() and date_add(curdate(), interval 60 day)) expiring_license_count
                from biz_company_profile c
                where c.deleted=0 and (c.company_name like ? or ifnull(c.short_name,'') like ? or ifnull(c.credit_code,'') like ?)
                order by c.is_default desc, c.updated_at desc
                """, like, like, like));
    }

    @GetMapping("/companies/{id}")
    public ApiResponse<Map<String, Object>> company(@PathVariable Long id) {
        return ApiResponse.ok(requireCompany(id));
    }

    @PostMapping("/companies")
    public ApiResponse<Object> createCompany(@RequestBody Map<String, Object> payload, HttpServletRequest request) {
        String name = text(payload, "companyName");
        if (name.isBlank()) throw new IllegalArgumentException("请填写公司全称");
        Map<String, Object> user = currentUser(request);
        if (bool(payload, "isDefault")) jdbcTemplate.update("update biz_company_profile set is_default=0 where deleted=0");
        jdbcTemplate.update("""
                insert into biz_company_profile(
                  company_name, short_name, credit_code, legal_representative, registered_capital, established_date,
                  registered_address, business_address, contact_phone, contact_email, business_scope,
                  invoice_title, invoice_tax_no, invoice_address_phone, invoice_bank_account,
                  is_default, status, remark, created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, name, text(payload, "shortName"), nullIfBlank(payload.get("creditCode")), text(payload, "legalRepresentative"),
                text(payload, "registeredCapital"), nullIfBlank(payload.get("establishedDate")), text(payload, "registeredAddress"),
                text(payload, "businessAddress"), text(payload, "contactPhone"), text(payload, "contactEmail"), text(payload, "businessScope"),
                value(payload, "invoiceTitle", name), text(payload, "invoiceTaxNo"), text(payload, "invoiceAddressPhone"),
                text(payload, "invoiceBankAccount"), bool(payload, "isDefault") ? 1 : 0, value(payload, "status", "正常"),
                text(payload, "remark"), user.get("id"), user.get("real_name"));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        audit(id, "COMPANY", id, "CREATE", "新增公司档案", user);
        return ApiResponse.ok(Map.of("id", id));
    }

    @PutMapping("/companies/{id}")
    public ApiResponse<Object> updateCompany(@PathVariable Long id, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        requireCompany(id);
        String name = text(payload, "companyName");
        if (name.isBlank()) throw new IllegalArgumentException("请填写公司全称");
        if (bool(payload, "isDefault")) jdbcTemplate.update("update biz_company_profile set is_default=0 where deleted=0 and id<>?", id);
        jdbcTemplate.update("""
                update biz_company_profile set
                  company_name=?, short_name=?, credit_code=?, legal_representative=?, registered_capital=?, established_date=?,
                  registered_address=?, business_address=?, contact_phone=?, contact_email=?, business_scope=?,
                  invoice_title=?, invoice_tax_no=?, invoice_address_phone=?, invoice_bank_account=?,
                  is_default=?, status=?, remark=?
                where id=? and deleted=0
                """, name, text(payload, "shortName"), nullIfBlank(payload.get("creditCode")), text(payload, "legalRepresentative"),
                text(payload, "registeredCapital"), nullIfBlank(payload.get("establishedDate")), text(payload, "registeredAddress"),
                text(payload, "businessAddress"), text(payload, "contactPhone"), text(payload, "contactEmail"), text(payload, "businessScope"),
                value(payload, "invoiceTitle", name), text(payload, "invoiceTaxNo"), text(payload, "invoiceAddressPhone"),
                text(payload, "invoiceBankAccount"), bool(payload, "isDefault") ? 1 : 0, value(payload, "status", "正常"), text(payload, "remark"), id);
        audit(id, "COMPANY", id, "UPDATE", "更新公司档案", currentUser(request));
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/companies/{id}")
    public ApiResponse<Object> deleteCompany(@PathVariable Long id, HttpServletRequest request) {
        requireCompany(id);
        Long contractCount = jdbcTemplate.queryForObject("select count(*) from biz_contract where deleted=0 and company_id=?", Long.class, id);
        if (contractCount != null && contractCount > 0) throw new IllegalArgumentException("该公司已关联合同，请先停用公司，不可直接删除");
        jdbcTemplate.update("update biz_company_profile set deleted=1, is_default=0 where id=?", id);
        audit(id, "COMPANY", id, "DELETE", "删除公司档案", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/companies/{companyId}/licenses")
    public ApiResponse<List<Map<String, Object>>> licenses(@PathVariable Long companyId) {
        requireCompany(companyId);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select l.*, concat('/company-info/files/license/', l.id, '/download') download_url
                from biz_company_license l where l.company_id=? and l.deleted=0 order by l.updated_at desc
                """, companyId));
    }

    @PostMapping("/companies/{companyId}/licenses")
    public ApiResponse<Object> createLicense(@PathVariable Long companyId,
                                             @RequestParam String licenseType,
                                             @RequestParam(defaultValue = "") String certificateNo,
                                             @RequestParam(defaultValue = "") String issuer,
                                             @RequestParam(defaultValue = "") String validFrom,
                                             @RequestParam(defaultValue = "") String validTo,
                                             @RequestParam(defaultValue = "false") boolean longTerm,
                                             @RequestParam(defaultValue = "有效") String status,
                                             @RequestParam(defaultValue = "") String remark,
                                             @RequestParam("file") MultipartFile file,
                                             HttpServletRequest request) throws Exception {
        requireCompany(companyId);
        StoredFile stored = storeFile("company-licenses", file);
        jdbcTemplate.update("""
                insert into biz_company_license(company_id, license_type, certificate_no, issuer, valid_from, valid_to,
                  long_term, status, remark, file_name, file_type, file_path, file_size)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, companyId, licenseType, certificateNo, issuer, blankToNull(validFrom), longTerm ? null : blankToNull(validTo),
                longTerm ? 1 : 0, status, remark, stored.originalName, stored.contentType, stored.path.toString(), stored.size);
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        audit(companyId, "LICENSE", id, "CREATE", "上传" + licenseType, currentUser(request));
        return ApiResponse.ok(Map.of("id", id));
    }

    @DeleteMapping("/licenses/{id}")
    public ApiResponse<Object> deleteLicense(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> row = requireResource("biz_company_license", id);
        jdbcTemplate.update("update biz_company_license set deleted=1 where id=?", id);
        audit(longValue(row.get("company_id")), "LICENSE", id, "DELETE", "删除证照资料", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/companies/{companyId}/templates")
    public ApiResponse<List<Map<String, Object>>> templates(@PathVariable Long companyId) {
        requireCompany(companyId);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select t.*, concat('/company-info/files/template/', t.id, '/download') download_url
                from biz_contract_template t where t.company_id=? and t.deleted=0 order by t.updated_at desc
                """, companyId));
    }

    @PostMapping("/companies/{companyId}/templates")
    public ApiResponse<Object> createTemplate(@PathVariable Long companyId,
                                              @RequestParam String templateName,
                                              @RequestParam(defaultValue = "其他") String templateCategory,
                                              @RequestParam(defaultValue = "V1.0") String versionNo,
                                              @RequestParam(defaultValue = "") String effectiveDate,
                                              @RequestParam(defaultValue = "启用") String status,
                                              @RequestParam(defaultValue = "") String description,
                                              @RequestParam("file") MultipartFile file,
                                              HttpServletRequest request) throws Exception {
        requireCompany(companyId);
        StoredFile stored = storeFile("contract-templates", file);
        jdbcTemplate.update("""
                insert into biz_contract_template(company_id, template_name, template_category, version_no, effective_date,
                  status, description, file_name, file_type, file_path, file_size)
                values(?,?,?,?,?,?,?,?,?,?,?)
                """, companyId, templateName, templateCategory, versionNo, blankToNull(effectiveDate), status,
                description, stored.originalName, stored.contentType, stored.path.toString(), stored.size);
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        audit(companyId, "TEMPLATE", id, "CREATE", "上传合同模板" + templateName + " " + versionNo, currentUser(request));
        return ApiResponse.ok(Map.of("id", id));
    }

    @PutMapping("/templates/{id}/status")
    public ApiResponse<Object> updateTemplateStatus(@PathVariable Long id, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> row = requireResource("biz_contract_template", id);
        String status = value(payload, "status", "启用");
        jdbcTemplate.update("update biz_contract_template set status=? where id=? and deleted=0", status, id);
        audit(longValue(row.get("company_id")), "TEMPLATE", id, "UPDATE_STATUS", "模板状态更新为" + status, currentUser(request));
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/templates/{id}")
    public ApiResponse<Object> deleteTemplate(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> row = requireResource("biz_contract_template", id);
        Long contractCount = jdbcTemplate.queryForObject("select count(*) from biz_contract where deleted=0 and template_id=?", Long.class, id);
        if (contractCount != null && contractCount > 0) {
            jdbcTemplate.update("update biz_contract_template set status='停用' where id=?", id);
        } else {
            jdbcTemplate.update("update biz_contract_template set deleted=1 where id=?", id);
        }
        audit(longValue(row.get("company_id")), "TEMPLATE", id, "DELETE", "删除或停用合同模板", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/companies/{companyId}/accounts")
    public ApiResponse<List<Map<String, Object>>> accounts(@PathVariable Long companyId) {
        requireCompany(companyId);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select id, company_id, account_type, account_name, account_value, bank_name, branch_name, bound_phone,
                  bound_email, account_purpose, manager_name, is_default, status, remark, created_at, updated_at
                from biz_company_account where company_id=? and deleted=0 order by is_default desc, updated_at desc
                """, companyId);
        rows.forEach(row -> {
            row.put("account_value_masked", mask(String.valueOf(row.getOrDefault("account_value", ""))));
            row.remove("account_value");
        });
        return ApiResponse.ok(rows);
    }

    @PostMapping("/companies/{companyId}/accounts")
    public ApiResponse<Object> createAccount(@PathVariable Long companyId, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        requireCompany(companyId);
        if (text(payload, "accountName").isBlank()) throw new IllegalArgumentException("请填写账号名称");
        if (bool(payload, "isDefault")) jdbcTemplate.update("update biz_company_account set is_default=0 where company_id=? and deleted=0", companyId);
        jdbcTemplate.update("""
                insert into biz_company_account(company_id, account_type, account_name, account_value, bank_name, branch_name,
                  bound_phone, bound_email, account_purpose, manager_name, is_default, status, remark)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, companyId, value(payload, "accountType", "银行账户"), text(payload, "accountName"), text(payload, "accountValue"),
                text(payload, "bankName"), text(payload, "branchName"), text(payload, "boundPhone"), text(payload, "boundEmail"),
                text(payload, "accountPurpose"), text(payload, "managerName"), bool(payload, "isDefault") ? 1 : 0,
                value(payload, "status", "启用"), text(payload, "remark"));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        audit(companyId, "ACCOUNT", id, "CREATE", "新增公司账号", currentUser(request));
        return ApiResponse.ok(Map.of("id", id));
    }

    @PutMapping("/accounts/{id}")
    public ApiResponse<Object> updateAccount(@PathVariable Long id, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> existing = requireResource("biz_company_account", id);
        Long companyId = longValue(existing.get("company_id"));
        if (bool(payload, "isDefault")) jdbcTemplate.update("update biz_company_account set is_default=0 where company_id=? and id<>? and deleted=0", companyId, id);
        Object accountValue = payload.containsKey("accountValue") && !text(payload, "accountValue").isBlank()
                ? text(payload, "accountValue") : existing.get("account_value");
        jdbcTemplate.update("""
                update biz_company_account set account_type=?, account_name=?, account_value=?, bank_name=?, branch_name=?,
                  bound_phone=?, bound_email=?, account_purpose=?, manager_name=?, is_default=?, status=?, remark=?
                where id=? and deleted=0
                """, value(payload, "accountType", String.valueOf(existing.get("account_type"))),
                value(payload, "accountName", String.valueOf(existing.get("account_name"))), accountValue,
                value(payload, "bankName", String.valueOf(existing.getOrDefault("bank_name", ""))),
                value(payload, "branchName", String.valueOf(existing.getOrDefault("branch_name", ""))),
                value(payload, "boundPhone", String.valueOf(existing.getOrDefault("bound_phone", ""))),
                value(payload, "boundEmail", String.valueOf(existing.getOrDefault("bound_email", ""))),
                value(payload, "accountPurpose", String.valueOf(existing.getOrDefault("account_purpose", ""))),
                value(payload, "managerName", String.valueOf(existing.getOrDefault("manager_name", ""))),
                bool(payload, "isDefault") ? 1 : 0, value(payload, "status", "启用"), text(payload, "remark"), id);
        audit(companyId, "ACCOUNT", id, "UPDATE", "更新公司账号", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/accounts/{id}/reveal")
    public ApiResponse<Map<String, Object>> revealAccount(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        requireSensitivePermission(user);
        Map<String, Object> row = requireResource("biz_company_account", id);
        Long companyId = longValue(row.get("company_id"));
        audit(companyId, "ACCOUNT", id, "REVEAL", "查看完整账号", user);
        return ApiResponse.ok(Map.of("accountValue", String.valueOf(row.getOrDefault("account_value", ""))));
    }

    @DeleteMapping("/accounts/{id}")
    public ApiResponse<Object> deleteAccount(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> row = requireResource("biz_company_account", id);
        jdbcTemplate.update("update biz_company_account set deleted=1, is_default=0 where id=?", id);
        audit(longValue(row.get("company_id")), "ACCOUNT", id, "DELETE", "删除公司账号", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/files/{kind}/{id}/download")
    public ResponseEntity<FileSystemResource> download(@PathVariable String kind, @PathVariable Long id) {
        String table = "license".equals(kind) ? "biz_company_license" : "template".equals(kind) ? "biz_contract_template" : null;
        if (table == null) return ResponseEntity.notFound().build();
        Map<String, Object> row = requireResource(table, id);
        Path path = Path.of(String.valueOf(row.get("file_path"))).normalize();
        if (!Files.exists(path) || !path.startsWith(Path.of(uploadDir).normalize())) return ResponseEntity.notFound().build();
        String fileName = String.valueOf(row.getOrDefault("file_name", "company-file"));
        String encoded = URLEncoder.encode(fileName, StandardCharsets.UTF_8).replace("+", "%20");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encoded)
                .body(new FileSystemResource(path));
    }

    private StoredFile storeFile(String folder, MultipartFile file) throws Exception {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请选择文件");
        Path directory = Path.of(uploadDir, folder).normalize();
        Files.createDirectories(directory);
        String original = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + original.replaceAll("[\\\\/]+", "_");
        Path target = directory.resolve(safeName).normalize();
        if (!target.startsWith(directory)) throw new IllegalArgumentException("文件名不合法");
        file.transferTo(target);
        return new StoredFile(original, file.getContentType(), target, file.getSize());
    }

    private Map<String, Object> requireCompany(Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from biz_company_profile where id=? and deleted=0", id);
        if (rows.isEmpty()) throw new IllegalArgumentException("公司档案不存在");
        return rows.get(0);
    }

    private Map<String, Object> requireResource(String table, Long id) {
        if (!List.of("biz_company_license", "biz_contract_template", "biz_company_account").contains(table)) {
            throw new IllegalArgumentException("资源类型不合法");
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from " + table + " where id=? and deleted=0", id);
        if (rows.isEmpty()) throw new IllegalArgumentException("资料不存在");
        requireCompany(longValue(rows.get(0).get("company_id")));
        return rows.get(0);
    }

    private Map<String, Object> currentUser(HttpServletRequest request) {
        return dataScopeService.currentUser(request);
    }

    private void requireSensitivePermission(Map<String, Object> user) {
        if (!authService.isSystemAdmin(user) && !authService.permissions(user).contains("companyInfo:sensitive")) {
            throw new IllegalArgumentException("无权查看完整账号");
        }
    }

    private void audit(Long companyId, String resourceType, Long resourceId, String action, String detail, Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_company_info_audit(company_id, resource_type, resource_id, action_type, action_detail, operator_id, operator_name)
                values(?,?,?,?,?,?,?)
                """, companyId, resourceType, resourceId, action, detail, user.get("id"), user.get("real_name"));
    }

    private String mask(String value) {
        if (value == null || value.isBlank() || "null".equals(value)) return "-";
        String trimmed = value.trim();
        if (trimmed.length() <= 4) return "****";
        if (trimmed.length() <= 8) return trimmed.substring(0, 2) + "****" + trimmed.substring(trimmed.length() - 2);
        return trimmed.substring(0, 4) + " **** **** " + trimmed.substring(trimmed.length() - 4);
    }

    private String text(Map<String, Object> payload, String key) {
        Object value = payload == null ? null : payload.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }

    private String value(Map<String, Object> payload, String key, String fallback) {
        String value = text(payload, key);
        return value.isBlank() ? fallback : value;
    }

    private boolean bool(Map<String, Object> payload, String key) {
        Object value = payload == null ? null : payload.get(key);
        if (value instanceof Boolean b) return b;
        if (value instanceof Number n) return n.intValue() != 0;
        return "true".equalsIgnoreCase(String.valueOf(value)) || "1".equals(String.valueOf(value));
    }

    private Object nullIfBlank(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private Long longValue(Object value) {
        return value == null ? null : Long.valueOf(String.valueOf(value));
    }

    private record StoredFile(String originalName, String contentType, Path path, long size) {}
}
