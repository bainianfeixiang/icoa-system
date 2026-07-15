package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/quotations")
public class QuotationController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public QuotationController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_quotation_seal (
                  id bigint primary key auto_increment,
                  company_id bigint not null,
                  seal_name varchar(160) not null,
                  file_name varchar(255) not null,
                  file_type varchar(100) default null,
                  file_path varchar(500) not null,
                  file_size bigint default 0,
                  is_default tinyint not null default 0,
                  status varchar(32) not null default '启用',
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_quotation_seal_company (company_id),
                  index idx_quotation_seal_status (status)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_quotation (
                  id bigint primary key auto_increment,
                  quote_no varchar(64) not null,
                  opportunity_id bigint default null,
                  company_id bigint not null,
                  company_name varchar(200) not null,
                  customer_name varchar(200) not null,
                  contact_name varchar(100) default null,
                  quote_date date not null,
                  valid_days int not null default 30,
                  invoice_type varchar(20) default null,
                  payment_terms varchar(500) default null,
                  service_cycle varchar(300) default null,
                  notes text default null,
                  subtotal decimal(14,2) not null default 0,
                  tax_amount decimal(14,2) not null default 0,
                  total_amount decimal(14,2) not null default 0,
                  status varchar(32) not null default '草稿',
                  seal_id bigint default null,
                  seal_name varchar(160) default null,
                  seal_position_x decimal(6,3) not null default 78.000,
                  seal_position_y decimal(6,3) not null default 82.000,
                  version_no int not null default 1,
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  submitted_at datetime default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  unique index uk_quotation_no (quote_no),
                  index idx_quotation_customer (customer_name),
                  index idx_quotation_status (status),
                  index idx_quotation_opportunity (opportunity_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_quotation_item (
                  id bigint primary key auto_increment,
                  quotation_id bigint not null,
                  item_name varchar(300) not null,
                  specification varchar(500) default null,
                  quantity decimal(12,2) not null default 1,
                  unit_name varchar(32) default '项',
                  unit_price decimal(14,2) not null default 0,
                  tax_rate decimal(8,4) not null default 0,
                  amount decimal(14,2) not null default 0,
                  sort_no int not null default 0,
                  created_at datetime not null default current_timestamp,
                  index idx_quotation_item_quote (quotation_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists biz_quotation_audit (
                  id bigint primary key auto_increment,
                  quotation_id bigint default null,
                  action_type varchar(64) not null,
                  action_detail varchar(500) default null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_quotation_audit_quote (quotation_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        seedPermissions();
    }

    private void seedPermissions() {
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('quotations:view','报价单管理查看','menu','opportunities:view','GET:/api/quotations/**',68,'enabled'),
                ('quotations:write','报价单管理维护','button','quotations:view','POST:/api/quotations/**;PUT:/api/quotations/**;DELETE:/api/quotations/**',69,'enabled'),
                ('quotations:seal','报价单印章维护','button','quotations:view',null,70,'enabled'),
                ('quotations:company','\u62a5\u4ef7\u516c\u53f8\u7ef4\u62a4','button','quotations:view',null,71,'enabled')
                """);
        for (String role : List.of("system_admin", "super_admin", "operation_manager", "admin", "sales_manager", "sales_consultant")) {
            jdbcTemplate.update("""
                    insert ignore into sys_role_permission(role_code, perm_code)
                    select ?, perm_code from sys_permission
                    where perm_code in ('quotations:view','quotations:write','quotations:seal')
                    """, role);
        }
        for (String role : List.of("system_admin", "super_admin", "operation_manager", "admin", "sales_manager")) {
            jdbcTemplate.update("""
                    insert ignore into sys_role_permission(role_code, perm_code)
                    select ?, perm_code from sys_permission where perm_code='quotations:company'
                    """, role);
        }
    }

    @GetMapping("/companies")
    public ApiResponse<List<Map<String, Object>>> quotationCompanies() {
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, company_name, short_name, is_default, status, invoice_title
                from biz_company_profile where deleted=0
                order by is_default desc, status asc, updated_at desc
                """));
    }

    @GetMapping("/companies/{id}")
    public ApiResponse<Map<String, Object>> quotationCompany(@PathVariable Long id, HttpServletRequest request) {
        requireCompanyPermission(request);
        return ApiResponse.ok(requireQuotationCompany(id));
    }

    @PostMapping("/companies")
    @Transactional
    public ApiResponse<Object> createQuotationCompany(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        requireCompanyPermission(request);
        String name=requiredText(p,"companyName","\u8bf7\u586b\u5199\u516c\u53f8\u5168\u79f0");
        String code=text(p,"creditCode"); validateQuotationCompany(null,name,code);
        boolean def=boolValue(p.get("isDefault"));
        if(def) jdbcTemplate.update("update biz_company_profile set is_default=0 where deleted=0");
        Map<String,Object> user=currentUser(request);
        jdbcTemplate.update("""
          insert into biz_company_profile(company_name,short_name,credit_code,invoice_title,invoice_tax_no,
            invoice_address_phone,invoice_bank_account,is_default,status,created_by,created_by_name)
          values(?,?,?,?,?,?,?,?,?,?,?)
          """,name,text(p,"shortName"),blankToNull(code),value(p,"invoiceTitle",name),text(p,"invoiceTaxNo"),
          text(p,"invoiceAddressPhone"),text(p,"invoiceBankAccount"),def?1:0,companyStatus(p),user.get("id"),user.get("real_name"));
        Long id=jdbcTemplate.queryForObject("select last_insert_id()",Long.class);
        audit(null,"COMPANY_CREATE","\u65b0\u589e\u62a5\u4ef7\u516c\u53f8 "+name,user);
        return ApiResponse.ok(Map.of("id",id));
    }

    @PutMapping("/companies/{id}")
    @Transactional
    public ApiResponse<Object> updateQuotationCompany(@PathVariable Long id,@RequestBody Map<String,Object> p,HttpServletRequest request) {
        requireCompanyPermission(request); requireQuotationCompany(id);
        String name=requiredText(p,"companyName","\u8bf7\u586b\u5199\u516c\u53f8\u5168\u79f0");
        String code=text(p,"creditCode"); validateQuotationCompany(id,name,code);
        boolean def=boolValue(p.get("isDefault"));
        if(def) jdbcTemplate.update("update biz_company_profile set is_default=0 where deleted=0 and id<>?",id);
        jdbcTemplate.update("""
          update biz_company_profile set company_name=?,short_name=?,credit_code=?,invoice_title=?,invoice_tax_no=?,
            invoice_address_phone=?,invoice_bank_account=?,is_default=?,status=? where id=? and deleted=0
          """,name,text(p,"shortName"),blankToNull(code),value(p,"invoiceTitle",name),text(p,"invoiceTaxNo"),
          text(p,"invoiceAddressPhone"),text(p,"invoiceBankAccount"),def?1:0,companyStatus(p),id);
        audit(null,"COMPANY_UPDATE","\u66f4\u65b0\u62a5\u4ef7\u516c\u53f8 "+name,currentUser(request));
        return ApiResponse.ok(null);
    }
    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword,
                                                       @RequestParam(defaultValue = "全部") String status,
                                                       HttpServletRequest request) {
        String like = "%" + keyword.trim() + "%";
        Map<String, Object> user = currentUser(request);
        boolean viewAll = dataScopeService.canViewAll(user);
        String scopeSql = viewAll ? "" : " and (q.owner_id=? or ifnull(q.owner_name,'')=?) ";
        String statusSql = "全部".equals(status) || status.isBlank() ? "" : " and q.status=? ";
        List<Object> params = new ArrayList<>(List.of(like, like, like));
        if (!viewAll) {
            params.add(dataScopeService.currentUserId(user));
            params.add(dataScopeService.currentRealName(user));
        }
        if (!statusSql.isBlank()) params.add(status);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select q.*, o.title opportunity_title,
                  (select count(*) from biz_quotation_item i where i.quotation_id=q.id) item_count
                from biz_quotation q
                left join biz_opportunity o on o.id=q.opportunity_id
                where q.deleted=0
                  and (q.quote_no like ? or q.customer_name like ? or ifnull(o.title,'') like ?)
                """ + scopeSql + statusSql + " order by q.updated_at desc", params.toArray()));
    }

    @GetMapping("/{id}")
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> quote = requireQuote(id, request);
        Map<String, Object> result = new LinkedHashMap<>(quote);
        result.put("items", jdbcTemplate.queryForList("select * from biz_quotation_item where quotation_id=? order by sort_no,id", id));
        return ApiResponse.ok(result);
    }

    @PostMapping
    @Transactional
    public ApiResponse<Object> create(@RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        Long opportunityId = requireOpportunityAccess(payload.get("opportunityId"), request);
        Long companyId = requiredLong(payload, "companyId", "请选择报价公司");
        Map<String, Object> company = requireQuotationCompany(companyId);
        if ("停用".equals(String.valueOf(company.get("status")))) throw new IllegalArgumentException("报价公司已停用");
        String companyName = String.valueOf(company.get("company_name"));
        Long sealId = longValue(payload.get("sealId"));
        validateSealForCompany(sealId, companyId);
        QuoteTotals totals = totals(payload);
        String quoteNo = nextQuoteNo();
        jdbcTemplate.update("""
                insert into biz_quotation(quote_no, opportunity_id, company_id, company_name, customer_name, contact_name,
                  quote_date, valid_days, invoice_type, payment_terms, service_cycle, notes, subtotal, tax_amount, total_amount,
                  status, seal_id, seal_name, seal_position_x, seal_position_y, owner_id, owner_name)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, quoteNo, opportunityId, companyId,
                companyName, requiredText(payload, "customerName", "请填写客户名称"),
                text(payload, "contactName"), dateValue(payload, "quoteDate"), intValue(payload.get("validDays"), 30), invoiceType(payload),
                text(payload, "paymentTerms"), text(payload, "serviceCycle"), text(payload, "notes"),
                totals.subtotal(), totals.tax(), totals.total(), "草稿",
                sealId, text(payload, "sealName"), position(payload.get("sealPositionX"), 78),
                position(payload.get("sealPositionY"), 82), user.get("id"), user.get("real_name"));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        saveItems(id, totals.items());
        audit(id, "CREATE", "新增报价单 " + quoteNo, user);
        return ApiResponse.ok(Map.of("id", id, "quoteNo", quoteNo));
    }

    @PutMapping("/{id}")
    @Transactional
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> current = requireQuote(id, request);
        if (!"草稿".equals(String.valueOf(current.get("status")))) throw new IllegalArgumentException("仅草稿报价单可以修改");
        Long opportunityId = requireOpportunityAccess(payload.get("opportunityId"), request);
        Long companyId = requiredLong(payload, "companyId", "请选择报价公司");
        Map<String, Object> company = requireQuotationCompany(companyId);
        if ("停用".equals(String.valueOf(company.get("status")))) throw new IllegalArgumentException("报价公司已停用");
        String companyName = String.valueOf(company.get("company_name"));
        Long sealId = longValue(payload.get("sealId"));
        validateSealForCompany(sealId, companyId);
        QuoteTotals totals = totals(payload);
        jdbcTemplate.update("""
                update biz_quotation set opportunity_id=?, company_id=?, company_name=?, customer_name=?, contact_name=?,
                  quote_date=?, valid_days=?, invoice_type=?, payment_terms=?, service_cycle=?, notes=?, subtotal=?, tax_amount=?, total_amount=?,
                  seal_id=?, seal_name=?, seal_position_x=?, seal_position_y=? where id=? and deleted=0
                """, opportunityId, companyId,
                companyName, requiredText(payload, "customerName", "请填写客户名称"),
                text(payload, "contactName"), dateValue(payload, "quoteDate"), intValue(payload.get("validDays"), 30), invoiceType(payload),
                text(payload, "paymentTerms"), text(payload, "serviceCycle"), text(payload, "notes"),
                totals.subtotal(), totals.tax(), totals.total(), sealId, text(payload, "sealName"),
                position(payload.get("sealPositionX"), 78), position(payload.get("sealPositionY"), 82), id);
        jdbcTemplate.update("delete from biz_quotation_item where quotation_id=?", id);
        saveItems(id, totals.items());
        audit(id, "UPDATE", "更新报价单内容及印章", currentUser(request));
        return ApiResponse.ok(null);
    }

    @PostMapping("/{id}/submit")
    public ApiResponse<Object> submit(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> quote = requireQuote(id, request);
        if (!"草稿".equals(String.valueOf(quote.get("status")))) throw new IllegalArgumentException("该报价单已提交");
        if (quote.get("opportunity_id") == null) throw new IllegalArgumentException("提交前请选择关联商机");
        requireOpportunityAccess(quote.get("opportunity_id"), request);
        if (quote.get("seal_id") == null) throw new IllegalArgumentException("提交前请选择电子印章");
        validateSealForCompany(Long.valueOf(String.valueOf(quote.get("seal_id"))), Long.valueOf(String.valueOf(quote.get("company_id"))));
        if (quote.get("invoice_type") == null || String.valueOf(quote.get("invoice_type")).isBlank()) {
            throw new IllegalArgumentException("提交前请选择发票类型");
        }
        if (textValue(quote.get("payment_terms")).isBlank()) throw new IllegalArgumentException("提交前请填写付款方式");
        if (textValue(quote.get("service_cycle")).isBlank()) throw new IllegalArgumentException("提交前请填写服务周期");
        if (decimal(quote.get("total_amount"), BigDecimal.ZERO).signum() <= 0) throw new IllegalArgumentException("报价总金额必须大于0");
        Integer invalidItems = jdbcTemplate.queryForObject("select count(*) from biz_quotation_item where quotation_id=? and quantity<=0", Integer.class, id);
        if (invalidItems != null && invalidItems > 0) throw new IllegalArgumentException("报价项目数量必须大于0");
        jdbcTemplate.update("update biz_quotation set status='待审批', submitted_at=now() where id=?", id);
        audit(id, "SUBMIT", "提交报价审批", currentUser(request));
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> quote = requireQuote(id, request);
        if (!"草稿".equals(String.valueOf(quote.get("status")))) throw new IllegalArgumentException("仅草稿报价单可以删除");
        jdbcTemplate.update("update biz_quotation set deleted=1 where id=?", id);
        audit(id, "DELETE", "删除报价草稿", currentUser(request));
        return ApiResponse.ok(null);
    }

    @GetMapping("/seals")
    public ApiResponse<List<Map<String, Object>>> seals(@RequestParam Long companyId) {
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, company_id, seal_name, file_name, file_type, file_size, is_default, status, created_by_name, created_at
                from biz_quotation_seal where company_id=? and deleted=0 and status='启用'
                order by is_default desc, updated_at desc
                """, companyId));
    }

    @PostMapping(value = "/seals", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Object> uploadSeal(@RequestParam Long companyId,
                                          @RequestParam String sealName,
                                          @RequestParam(defaultValue = "false") boolean isDefault,
                                          @RequestParam("file") MultipartFile file,
                                          HttpServletRequest request) throws Exception {
        requireSealPermission(request);
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        if (!(type.equals("image/png") || type.equals("image/jpeg") || original.endsWith(".png") || original.endsWith(".jpg") || original.endsWith(".jpeg"))) {
            throw new IllegalArgumentException("印章仅支持PNG或JPG图片");
        }
        if (file.getSize() > 5L * 1024 * 1024) throw new IllegalArgumentException("印章图片不能超过5MB");
        if (isDefault) jdbcTemplate.update("update biz_quotation_seal set is_default=0 where company_id=? and deleted=0", companyId);
        StoredFile stored = storeFile("quotation-seals/" + companyId, file);
        Map<String, Object> user = currentUser(request);
        jdbcTemplate.update("""
                insert into biz_quotation_seal(company_id, seal_name, file_name, file_type, file_path, file_size, is_default, created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?)
                """, companyId, sealName.trim(), stored.originalName(), stored.contentType(), stored.path().toString(), stored.size(),
                isDefault ? 1 : 0, user.get("id"), user.get("real_name"));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        return ApiResponse.ok(Map.of("id", id));
    }

    @GetMapping("/seals/{id}/content")
    public ResponseEntity<FileSystemResource> sealContent(@PathVariable Long id) {
        Map<String, Object> seal = requireSeal(id);
        Path base = Path.of(uploadDir).normalize();
        Path path = Path.of(String.valueOf(seal.get("file_path"))).normalize();
        if (!path.startsWith(base) || !Files.exists(path)) return ResponseEntity.notFound().build();
        MediaType mediaType;
        try { mediaType = MediaType.parseMediaType(String.valueOf(seal.getOrDefault("file_type", "image/png"))); }
        catch (Exception ignored) { mediaType = MediaType.IMAGE_PNG; }
        return ResponseEntity.ok().contentType(mediaType).body(new FileSystemResource(path));
    }

    private QuoteTotals totals(Map<String, Object> payload) {
        Object raw = payload.get("items");
        if (!(raw instanceof List<?> list) || list.isEmpty()) throw new IllegalArgumentException("请至少添加一个报价项目");
        List<QuoteItem> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal tax = BigDecimal.ZERO;
        for (Object object : list) {
            if (!(object instanceof Map<?, ?> map)) continue;
            String name = textMap(map, "itemName");
            if (name.isBlank()) throw new IllegalArgumentException("请填写服务项目名称");
            BigDecimal quantity = decimal(map.get("quantity"), BigDecimal.ONE);
            BigDecimal price = decimal(map.get("unitPrice"), BigDecimal.ZERO);
            BigDecimal rate = decimal(map.get("taxRate"), BigDecimal.ZERO);
            if (quantity.signum() < 0 || price.signum() < 0 || rate.signum() < 0) throw new IllegalArgumentException("数量、单价和税率不能为负数");
            if (rate.compareTo(BigDecimal.ONE) > 0) throw new IllegalArgumentException("税率不能超过100%");
            BigDecimal base = quantity.multiply(price).setScale(2, RoundingMode.HALF_UP);
            BigDecimal itemTax = base.multiply(rate).setScale(2, RoundingMode.HALF_UP);
            BigDecimal amount = base.add(itemTax);
            subtotal = subtotal.add(base);
            tax = tax.add(itemTax);
            items.add(new QuoteItem(name, textMap(map, "specification"), quantity, valueMap(map, "unitName", "项"), price, rate, amount));
        }
        if (items.isEmpty()) throw new IllegalArgumentException("请至少添加一个报价项目");
        return new QuoteTotals(items, subtotal, tax, subtotal.add(tax));
    }

    private void saveItems(Long quotationId, List<QuoteItem> items) {
        for (int index = 0; index < items.size(); index++) {
            QuoteItem item = items.get(index);
            jdbcTemplate.update("""
                    insert into biz_quotation_item(quotation_id,item_name,specification,quantity,unit_name,unit_price,tax_rate,amount,sort_no)
                    values(?,?,?,?,?,?,?,?,?)
                    """, quotationId, item.name(), item.specification(), item.quantity(), item.unit(), item.price(), item.taxRate(), item.amount(), index + 1);
        }
    }

    private String nextQuoteNo() {
        String prefix = "BJ" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        Integer count = jdbcTemplate.queryForObject("select count(*) from biz_quotation where quote_no like ?", Integer.class, prefix + "%");
        return prefix + String.format("%03d", (count == null ? 0 : count) + 1);
    }

    private String invoiceType(Map<String, Object> payload) {
        String value = requiredText(payload, "invoiceType", "请选择发票类型");
        if (!List.of("专票", "普票").contains(value)) throw new IllegalArgumentException("发票类型不合法");
        return value;
    }

    private BigDecimal position(Object value, int fallback) {
        BigDecimal result = decimal(value, BigDecimal.valueOf(fallback));
        if (result.compareTo(BigDecimal.valueOf(8)) < 0 || result.compareTo(BigDecimal.valueOf(92)) > 0) {
            throw new IllegalArgumentException("电子印章位置必须位于可打印区域内");
        }
        return result.setScale(3, RoundingMode.HALF_UP);
    }

    private Map<String, Object> requireQuote(Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        boolean viewAll = dataScopeService.canViewAll(user);
        String scopeSql = viewAll ? "" : " and (owner_id=? or ifnull(owner_name,'')=?)";
        List<Object> params = new ArrayList<>(List.of(id));
        if (!viewAll) {
            params.add(dataScopeService.currentUserId(user));
            params.add(dataScopeService.currentRealName(user));
        }
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from biz_quotation where id=? and deleted=0" + scopeSql, params.toArray());
        if (rows.isEmpty()) throw new IllegalArgumentException("报价单不存在或无权访问");
        return rows.get(0);
    }

    private Long requireOpportunityAccess(Object rawId, HttpServletRequest request) {
        Long id = longValue(rawId);
        if (id == null) throw new IllegalArgumentException("请选择关联商机");
        Map<String, Object> user = currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "o", true);
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from biz_opportunity o where o.id=? and o.deleted=0 and " + scope, Integer.class, id);
        if (count == null || count == 0) throw new IllegalArgumentException("关联商机不存在或无权访问");
        return id;
    }

    private void validateSealForCompany(Long sealId, Long companyId) {
        if (sealId == null) return;
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from biz_quotation_seal
                where id=? and company_id=? and deleted=0 and status='启用'
                """, Integer.class, sealId, companyId);
        if (count == null || count == 0) throw new IllegalArgumentException("电子印章不属于当前报价公司或已停用");
    }

    private String textValue(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }

    private Map<String, Object> requireSeal(Long id) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from biz_quotation_seal where id=? and deleted=0", id);
        if (rows.isEmpty()) throw new IllegalArgumentException("电子印章不存在");
        return rows.get(0);
    }

    private Map<String,Object> requireQuotationCompany(Long id) {
        List<Map<String,Object>> rows=jdbcTemplate.queryForList("""
          select id,company_name,short_name,credit_code,invoice_title,invoice_tax_no,invoice_address_phone,
            invoice_bank_account,is_default,status from biz_company_profile where id=? and deleted=0
          """,id);
        if(rows.isEmpty()) throw new IllegalArgumentException("\u62a5\u4ef7\u516c\u53f8\u4e0d\u5b58\u5728");
        return rows.get(0);
    }

    private void validateQuotationCompany(Long id,String name,String code) {
        Long n=jdbcTemplate.queryForObject("select count(*) from biz_company_profile where deleted=0 and company_name=? and (? is null or id<>?)",Long.class,name,id,id);
        if(n!=null&&n>0) throw new IllegalArgumentException("\u516c\u53f8\u5168\u79f0\u5df2\u5b58\u5728");
        if(!code.isBlank()){
          Long c=jdbcTemplate.queryForObject("select count(*) from biz_company_profile where deleted=0 and credit_code=? and (? is null or id<>?)",Long.class,code,id,id);
          if(c!=null&&c>0) throw new IllegalArgumentException("\u7edf\u4e00\u793e\u4f1a\u4fe1\u7528\u4ee3\u7801\u5df2\u5b58\u5728");
        }
    }

    private String companyStatus(Map<String,Object> p) {
        String v=value(p,"status","\u6b63\u5e38");
        if(!List.of("\u6b63\u5e38","\u505c\u7528").contains(v)) throw new IllegalArgumentException("\u516c\u53f8\u72b6\u6001\u4e0d\u5408\u6cd5");
        return v;
    }

    private boolean boolValue(Object v){return v instanceof Boolean b?b:"1".equals(String.valueOf(v))||"true".equalsIgnoreCase(String.valueOf(v));}
    private Object blankToNull(String v){return v==null||v.isBlank()?null:v;}

    private void requireCompanyPermission(HttpServletRequest request) {
        Map<String,Object> u=currentUser(request);
        if(!authService.isSystemAdmin(u)&&!authService.permissions(u).contains("quotations:company"))
          throw new IllegalArgumentException("\u65e0\u6743\u7ef4\u62a4\u62a5\u4ef7\u516c\u53f8");
    }
    private void requireSealPermission(HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (!authService.isSystemAdmin(user) && !authService.permissions(user).contains("quotations:seal")) {
            throw new IllegalArgumentException("无权维护电子印章");
        }
    }

    private StoredFile storeFile(String folder, MultipartFile file) throws Exception {
        Path directory = Path.of(uploadDir, folder).normalize();
        Files.createDirectories(directory);
        String original = file.getOriginalFilename() == null ? "seal.png" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + original.replaceAll("[\\\\/]+", "_");
        Path target = directory.resolve(safeName).normalize();
        if (!target.startsWith(directory)) throw new IllegalArgumentException("文件名不合法");
        file.transferTo(target);
        return new StoredFile(original, file.getContentType(), target, file.getSize());
    }

    private Map<String, Object> currentUser(HttpServletRequest request) { return dataScopeService.currentUser(request); }

    private void audit(Long quotationId, String action, String detail, Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into biz_quotation_audit(quotation_id, action_type, action_detail, operator_id, operator_name)
                values(?,?,?,?,?)
                """, quotationId, action, detail, user.get("id"), user.get("real_name"));
    }

    private String text(Map<String, Object> payload, String key) {
        Object value = payload == null ? null : payload.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }

    private String requiredText(Map<String, Object> payload, String key, String message) {
        String value = text(payload, key);
        if (value.isBlank()) throw new IllegalArgumentException(message);
        return value;
    }

    private String value(Map<String, Object> payload, String key, String fallback) {
        String value = text(payload, key);
        return value.isBlank() ? fallback : value;
    }

    private Long requiredLong(Map<String, Object> payload, String key, String message) {
        Long value = longValue(payload.get(key));
        if (value == null) throw new IllegalArgumentException(message);
        return value;
    }

    private String dateValue(Map<String, Object> payload, String key) {
        String value = text(payload, key);
        return value.isBlank() ? LocalDate.now().toString() : value;
    }

    private Long longValue(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        return Long.valueOf(String.valueOf(value));
    }

    private int intValue(Object value, int fallback) {
        if (value == null || String.valueOf(value).isBlank()) return fallback;
        return Integer.parseInt(String.valueOf(value));
    }

    private BigDecimal decimal(Object value, BigDecimal fallback) {
        if (value == null || String.valueOf(value).isBlank()) return fallback;
        return new BigDecimal(String.valueOf(value));
    }

    private String textMap(Map<?, ?> map, String key) {
        Object value = map.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }

    private String valueMap(Map<?, ?> map, String key, String fallback) {
        String value = textMap(map, key);
        return value.isBlank() ? fallback : value;
    }

    private record QuoteItem(String name, String specification, BigDecimal quantity, String unit, BigDecimal price, BigDecimal taxRate, BigDecimal amount) {}
    private record QuoteTotals(List<QuoteItem> items, BigDecimal subtotal, BigDecimal tax, BigDecimal total) {}
    private record StoredFile(String originalName, String contentType, Path path, long size) {}
}
