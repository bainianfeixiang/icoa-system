package com.yidong.icoa.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.EnterpriseNameUniquenessService;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/crm/customer-imports")
public class CrmCustomerImportController {
    private static final int MAX_ROWS = 5000;
    private static final Set<String> SERVICE_TYPES = Set.of(
            "ISO9001", "ISO9001质量管理体系", "ISO三体系", "AAA信用认证", "AAA信用等级企业",
            "国军标", "商标", "商标注册", "软件著作权", "软件著作权申报",
            "实用新型", "发明专利", "高新企业",
            "工程建设体系-50430", "ISO27001信息安全", "ISO22000食品安全",
            "HSE健康安全环境体系", "HACCP危害分析关键控制点",
            "综合服务认证", "企业资质办理", "企业联系认证", "认证", "软著", "专利", "论文", "组合服务", "其他");
    private static final Map<String, String> HEADER_ALIASES = headerAliases();

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final ObjectMapper objectMapper;
    private final EnterpriseNameUniquenessService enterpriseNameUniquenessService;

    public CrmCustomerImportController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService,
                                       ObjectMapper objectMapper,
                                       EnterpriseNameUniquenessService enterpriseNameUniquenessService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.objectMapper = objectMapper;
        this.enterpriseNameUniquenessService = enterpriseNameUniquenessService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists crm_customer_import_batch (
                  id bigint primary key auto_increment,
                  batch_no varchar(64) not null,
                  file_name varchar(255) not null,
                  status varchar(32) not null default 'PREVIEW',
                  duplicate_strategy varchar(32) default 'SKIP',
                  total_count int not null default 0,
                  valid_count int not null default 0,
                  duplicate_count int not null default 0,
                  error_count int not null default 0,
                  success_count int not null default 0,
                  skipped_count int not null default 0,
                  failed_count int not null default 0,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  confirmed_at datetime default null,
                  unique key uk_crm_import_batch_no (batch_no),
                  index idx_crm_import_created_at (created_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_customer_import_item (
                  id bigint primary key auto_increment,
                  batch_id bigint not null,
                  row_no int not null,
                  raw_json text default null,
                  normalized_json text default null,
                  validation_status varchar(32) not null,
                  error_message varchar(1000) default null,
                  duplicate_customer_id bigint default null,
                  result_customer_id bigint default null,
                  process_status varchar(32) default 'PENDING',
                  created_at datetime not null default current_timestamp,
                  index idx_crm_import_item_batch (batch_id),
                  index idx_crm_import_item_status (validation_status)
                ) engine=InnoDB default charset=utf8mb4
                """);
        // 添加 business_line 列到导入批次表
        Integer colExists = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema=database() and table_name='crm_customer_import_batch' and column_name='business_line'
                """, Integer.class);
        if (colExists == null || colExists == 0) {
            jdbcTemplate.execute("alter table crm_customer_import_batch add column business_line varchar(32) default 'sales'");
        }
    }

    @GetMapping("/template")
    public ResponseEntity<byte[]> template() throws Exception {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("公海客户导入模板");
            String[] headers = {
                    "客户名称*", "联系人*", "联系电话*", "意向业务*", "客户来源*",
                    "统一社会信用代码", "微信号", "地区", "行业", "客户等级", "标签",
                    "重要程度", "原私域负责人", "进入公海时间", "下次跟进日期", "备注"
            };
            Row header = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                header.createCell(i).setCellValue(headers[i]);
                sheet.setColumnWidth(i, i == 0 ? 7000 : 4500);
            }
            Row example = sheet.createRow(1);
            String[] values = {
                    "示例科技有限公司", "张经理", "13800138000", "认证", "Excel导入",
                    "91610000XXXXXXXXXX", "zhangsan", "陕西西安", "软件和信息技术服务",
                    "B", "ISO9001,高意向", "高", "", "2025-03-15", "2026-06-15", "示例行，正式导入前请删除"
            };
            for (int i = 0; i < values.length; i++) example.createCell(i).setCellValue(values[i]);
            workbook.write(out);
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename*=UTF-8''%E5%85%AC%E6%B5%B7%E5%AE%A2%E6%88%B7%E5%AF%BC%E5%85%A5%E6%A8%A1%E6%9D%BF.xlsx")
                    .body(out.toByteArray());
        }
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> batches(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = isManager(user) ? "" : " where created_by=" + dataScopeService.currentUserId(user);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, batch_no batchNo, file_name fileName, status,
                       duplicate_strategy duplicateStrategy, total_count totalCount,
                       valid_count validCount, duplicate_count duplicateCount, error_count errorCount,
                       success_count successCount, skipped_count skippedCount, failed_count failedCount,
                       created_by_name createdByName,
                       date_format(created_at, '%Y-%m-%d %H:%i') createdAt,
                       date_format(confirmed_at, '%Y-%m-%d %H:%i') confirmedAt
                from crm_customer_import_batch
                """ + scope + " order by created_at desc limit 50"));
    }

    @GetMapping("/{id}")
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest request) {
        requireBatchVisible(id, request);
        return ApiResponse.ok(batchDetail(id));
    }

    @PostMapping("/preview")
    @Transactional
    public ApiResponse<Map<String, Object>> preview(@RequestParam("file") MultipartFile file,
                                                    @RequestParam(defaultValue = "") String businessLine,
                                                    HttpServletRequest request) throws Exception {
        validateFile(file);
        Map<String, Object> user = dataScopeService.currentUser(request);
        String bl = businessLine.isBlank() ? getBusinessLine(user) : businessLine;
        String batchNo = "CRM-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"))
                + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
        jdbcTemplate.update("""
                insert into crm_customer_import_batch(batch_no, file_name, created_by, created_by_name, business_line)
                values(?,?,?,?,?)
                """, batchNo, cleanFileName(file.getOriginalFilename()), dataScopeService.currentUserId(user),
                dataScopeService.currentRealName(user), bl);
        Long batchId = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);

        int total = 0;
        int valid = 0;
        int duplicate = 0;
        int error = 0;
        Set<String> fileKeys = new LinkedHashSet<>();
        DataFormatter formatter = new DataFormatter();
        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            Sheet sheet = workbook.getSheetAt(0);
            if (sheet == null || sheet.getLastRowNum() < 1) {
                throw new IllegalArgumentException("Excel中没有可导入的数据");
            }
            Map<Integer, String> columns = readColumns(sheet.getRow(0), formatter);
            requireHeaders(columns);
            for (int rowIndex = 1; rowIndex <= sheet.getLastRowNum(); rowIndex++) {
                Row row = sheet.getRow(rowIndex);
                if (row == null || isBlankRow(row, formatter)) continue;
                total++;
                if (total > MAX_ROWS) throw new IllegalArgumentException("单次最多导入" + MAX_ROWS + "条客户");
                Map<String, String> raw = readRow(row, columns, formatter);
                Map<String, String> normalized = normalize(raw);
                Validation validation = validate(normalized, fileKeys);
                if ("VALID".equals(validation.status())) valid++;
                else if ("DUPLICATE".equals(validation.status())) duplicate++;
                else error++;
                jdbcTemplate.update("""
                        insert into crm_customer_import_item(batch_id, row_no, raw_json, normalized_json,
                          validation_status, error_message, duplicate_customer_id)
                        values(?,?,?,?,?,?,?)
                        """, batchId, rowIndex + 1, objectMapper.writeValueAsString(raw),
                        objectMapper.writeValueAsString(normalized), validation.status(), validation.message(),
                        validation.duplicateCustomerId());
            }
        } catch (Exception ex) {
            jdbcTemplate.update("delete from crm_customer_import_item where batch_id=?", batchId);
            jdbcTemplate.update("delete from crm_customer_import_batch where id=?", batchId);
            throw ex;
        }
        jdbcTemplate.update("""
                update crm_customer_import_batch
                set total_count=?, valid_count=?, duplicate_count=?, error_count=?
                where id=?
                """, total, valid, duplicate, error, batchId);
        return ApiResponse.ok(batchDetail(batchId));
    }

    @PostMapping("/{id}/confirm")
    @Transactional
    public ApiResponse<Map<String, Object>> confirm(@PathVariable Long id,
                                                   @RequestBody(required = false) Map<String, Object> body,
                                                   HttpServletRequest request) throws Exception {
        requireBatchVisible(id, request);
        String strategy = value(body, "strategy", "SKIP").toUpperCase(Locale.ROOT);
        if (!Set.of("SKIP", "UPDATE", "MERGE").contains(strategy)) {
            throw new IllegalArgumentException("不支持的重复客户处理方式");
        }
        String status = jdbcTemplate.queryForObject(
                "select status from crm_customer_import_batch where id=?", String.class, id);
        if (!"PREVIEW".equals(status)) throw new IllegalArgumentException("该批次已经确认，不能重复导入");

        Map<String, Object> user = dataScopeService.currentUser(request);

        // 读取批次的业务线
        String batchBusinessLine = jdbcTemplate.queryForObject(
                "select ifnull(business_line,'sales') from crm_customer_import_batch where id=?",
                String.class, id);

        List<Map<String, Object>> items = jdbcTemplate.queryForList("""
                select id, normalized_json, validation_status, duplicate_customer_id
                from crm_customer_import_item where batch_id=? order by row_no
                """, id);
        int success = 0;
        int skipped = 0;
        int failed = 0;
        for (Map<String, Object> item : items) {
            Long itemId = number(item.get("id"));
            String validationStatus = String.valueOf(item.get("validation_status"));
            if ("ERROR".equals(validationStatus) || "PRIVATE_DUPLICATE".equals(validationStatus)) {
                jdbcTemplate.update("update crm_customer_import_item set process_status='FAILED' where id=?", itemId);
                failed++;
                continue;
            }
            Map<String, String> data = objectMapper.readValue(String.valueOf(item.get("normalized_json")),
                    new TypeReference<>() {});
            if (enterpriseNameUniquenessService.exists(data.get("customerName"), null)) {
                jdbcTemplate.update("""
                        update crm_customer_import_item
                        set validation_status='ERROR', error_message=?, process_status='FAILED'
                        where id=?
                        """, EnterpriseNameUniquenessService.DUPLICATE_MESSAGE, itemId);
                failed++;
                continue;
            }
            Long duplicateId = number(item.get("duplicate_customer_id"));
            if ("DUPLICATE".equals(validationStatus) && "SKIP".equals(strategy)) {
                jdbcTemplate.update("update crm_customer_import_item set process_status='SKIPPED' where id=?", itemId);
                skipped++;
                continue;
            }
            Long customerId;
            if ("DUPLICATE".equals(validationStatus)) {
                customerId = duplicateId;
                updatePublicCustomer(customerId, data, "MERGE".equals(strategy));
            } else {
                customerId = insertPublicCustomer(data, user, batchBusinessLine);
                logImport(customerId, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
            }
            jdbcTemplate.update("""
                    update crm_customer_import_item
                    set process_status='SUCCESS', result_customer_id=?
                    where id=?
                    """, customerId, itemId);
            success++;
        }
        jdbcTemplate.update("""
                update crm_customer_import_batch
                set status='CONFIRMED', duplicate_strategy=?, success_count=?, skipped_count=?,
                    failed_count=?, confirmed_at=now()
                where id=?
                """, strategy, success, skipped, failed, id);
        return ApiResponse.ok(batchDetail(id));
    }

    private Map<String, Object> batchDetail(Long id) {
        Map<String, Object> batch = jdbcTemplate.queryForMap("""
                select id, batch_no batchNo, file_name fileName, status,
                       duplicate_strategy duplicateStrategy, total_count totalCount,
                       valid_count validCount, duplicate_count duplicateCount, error_count errorCount,
                       success_count successCount, skipped_count skippedCount, failed_count failedCount,
                       created_by_name createdByName,
                       date_format(created_at, '%Y-%m-%d %H:%i') createdAt,
                       date_format(confirmed_at, '%Y-%m-%d %H:%i') confirmedAt
                from crm_customer_import_batch where id=?
                """, id);
        List<Map<String, Object>> items = jdbcTemplate.queryForList("""
                select id, row_no rowNo, normalized_json normalizedJson, validation_status validationStatus,
                       error_message errorMessage, duplicate_customer_id duplicateCustomerId,
                       result_customer_id resultCustomerId, process_status processStatus
                from crm_customer_import_item where batch_id=? order by row_no limit 500
                """, id);
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Map<String, Object> item : items) {
            Map<String, Object> row = new LinkedHashMap<>(item);
            try {
                row.putAll(objectMapper.readValue(String.valueOf(item.get("normalizedJson")),
                        new TypeReference<Map<String, String>>() {}));
            } catch (Exception ignored) {
                row.put("errorMessage", "预览数据解析失败");
            }
            row.remove("normalizedJson");
            rows.add(row);
        }
        batch.put("rows", rows);
        return batch;
    }

    private Validation validate(Map<String, String> data, Set<String> fileKeys) {
        List<String> errors = new ArrayList<>();
        if (data.get("customerName").isBlank()) errors.add("客户名称不能为空");
        if (data.get("contactName").isBlank()) errors.add("联系人不能为空");
        if (data.get("contactPhone").isBlank()) errors.add("联系电话不能为空");
        else if (!data.get("contactPhone").matches("^[0-9+\\-() ]{6,30}$")) errors.add("联系电话格式不正确");
        if (data.get("serviceInterest").isBlank()) errors.add("意向业务不能为空");
        if (data.get("source").isBlank()) errors.add("客户来源不能为空");
        if (!data.get("nextFollowDate").isBlank()) {
            try {
                LocalDate.parse(data.get("nextFollowDate"));
            } catch (DateTimeParseException ex) {
                errors.add("下次跟进日期格式应为YYYY-MM-DD");
            }
        }
        String fileKey = duplicateKey(data);
        if (!fileKey.isBlank() && !fileKeys.add(fileKey)) errors.add("Excel文件内存在重复客户");
        if (!errors.isEmpty()) return new Validation("ERROR", String.join("；", errors), null);

        if (enterpriseNameUniquenessService.exists(data.get("customerName"), null)) {
            return new Validation("ERROR", EnterpriseNameUniquenessService.DUPLICATE_MESSAGE, null);
        }

        List<Map<String, Object>> matches = findDuplicates(data);
        if (matches.isEmpty()) return new Validation("VALID", "", null);
        Map<String, Object> match = matches.get(0);
        Long customerId = number(match.get("id"));
        String pool = String.valueOf(match.get("pool_type"));
        if ("private".equals(pool)) {
            String owner = String.valueOf(match.getOrDefault("owner_name", ""));
            return new Validation("PRIVATE_DUPLICATE",
                    "客户已属于私域" + (owner.isBlank() ? "" : "，当前持有人：" + owner), customerId);
        }
        return new Validation("DUPLICATE", "数据库中已存在公海客户", customerId);
    }

    private List<Map<String, Object>> findDuplicates(Map<String, String> data) {
        String creditCode = data.get("creditCode");
        String phone = data.get("contactPhone");
        String name = data.get("customerName");
        return jdbcTemplate.queryForList("""
                select id, pool_type, owner_name
                from crm_customer
                where deleted=0 and (
                  (?<>'' and credit_code=?) or
                  (?<>'' and contact_phone=?) or
                  (?<>'' and customer_name=?)
                )
                order by case when pool_type='private' then 0 else 1 end, updated_at desc
                limit 1
                """, creditCode, creditCode, phone, phone, name, name);
    }

    private String getBusinessLine(Map<String, Object> user) {
        if (dataScopeService.canViewAll(user)) {
            // 管理员通过角色判断业务线
            try {
                String roleCode = jdbcTemplate.queryForObject(
                        "select role_code from sys_user_role where user_id=? limit 1",
                        String.class, dataScopeService.currentUserId(user));
                if (roleCode != null && (roleCode.contains("investment") || roleCode.contains("招商"))) {
                    return "investment";
                }
            } catch (Exception ignored) {}
        }
        return "sales";
    }

    private Long insertPublicCustomer(Map<String, String> data, Map<String, Object> user, String businessLine) {
        String publicSourceAt = data.get("publicSourceAt");
        jdbcTemplate.update("""
                insert into crm_customer(customer_name, credit_code, contact_name, contact_phone, wechat,
                  region, industry, source, service_interest, tags, customer_level, status, deal_status,
                  pool_type, owner_id, owner_name, public_source_owner_name, public_source_at,
                  release_reason, next_follow_date, remark, created_by, created_by_name, business_line)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,'public',null,'',?,ifnull(nullif(?,''),now()),'Excel导入',?,?,?,?,?)
                """, data.get("customerName"), data.get("creditCode"), data.get("contactName"),
                data.get("contactPhone"), data.get("wechat"), data.get("region"), data.get("industry"),
                data.get("source"), data.get("serviceInterest"), data.get("tags"), data.get("customerLevel"),
                "公海待开发", "未成交", data.get("sourcePrivateOwner"), publicSourceAt,
                emptyToNull(data.get("nextFollowDate")), data.get("remark"),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user),
                businessLine);
        return jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
    }

    private void updatePublicCustomer(Long id, Map<String, String> data, boolean merge) {
        if (merge) {
            jdbcTemplate.update("""
                    update crm_customer set
                      customer_name=if(?='',customer_name,?), credit_code=if(?='',credit_code,?),
                      contact_name=if(?='',contact_name,?), contact_phone=if(?='',contact_phone,?),
                      wechat=if(?='',wechat,?), region=if(?='',region,?), industry=if(?='',industry,?),
                      source=if(?='',source,?), service_interest=if(?='',service_interest,?),
                      tags=if(?='',tags,?), customer_level=if(?='',customer_level,?),
                      public_source_owner_name=if(?='',public_source_owner_name,?),
                      next_follow_date=if(?='',next_follow_date,?), remark=if(?='',remark,?)
                    where id=? and deleted=0 and pool_type='public'
                    """, pairs(data, "customerName", "creditCode", "contactName", "contactPhone", "wechat",
                    "region", "industry", "source", "serviceInterest", "tags", "customerLevel",
                    "sourcePrivateOwner", "nextFollowDate", "remark", id));
        } else {
            jdbcTemplate.update("""
                    update crm_customer set customer_name=?, credit_code=?, contact_name=?, contact_phone=?,
                      wechat=?, region=?, industry=?, source=?, service_interest=?, tags=?, customer_level=?,
                      public_source_owner_name=?, next_follow_date=?, remark=?
                    where id=? and deleted=0 and pool_type='public'
                    """, data.get("customerName"), data.get("creditCode"), data.get("contactName"),
                    data.get("contactPhone"), data.get("wechat"), data.get("region"), data.get("industry"),
                    data.get("source"), data.get("serviceInterest"), data.get("tags"), data.get("customerLevel"),
                    data.get("sourcePrivateOwner"), emptyToNull(data.get("nextFollowDate")), data.get("remark"), id);
        }
    }

    private void logImport(Long customerId, Long userId, String userName) {
        jdbcTemplate.update("""
                insert into crm_customer_pool_log(customer_id, action, from_pool, to_pool,
                  from_owner_name, to_owner_name, remark, operator_id, operator_name)
                values(?,'excel_import','','public','','','Excel导入公海客户',?,?)
                """, customerId, userId, userName);
    }

    private void requireBatchVisible(Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from crm_customer_import_batch
                where id=? and (created_by=? or ?)
                """, Integer.class, id, dataScopeService.currentUserId(user), isManager(user));
        if (count == null || count == 0) throw new IllegalArgumentException("导入批次不存在或无权访问");
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请选择Excel文件");
        String name = cleanFileName(file.getOriginalFilename()).toLowerCase(Locale.ROOT);
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
            throw new IllegalArgumentException("仅支持.xlsx或.xls文件");
        }
    }

    private Map<Integer, String> readColumns(Row header, DataFormatter formatter) {
        Map<Integer, String> columns = new LinkedHashMap<>();
        if (header == null) return columns;
        for (Cell cell : header) {
            String title = formatter.formatCellValue(cell).trim().replace("*", "");
            String key = HEADER_ALIASES.get(title);
            if (key != null) columns.put(cell.getColumnIndex(), key);
        }
        return columns;
    }

    private void requireHeaders(Map<Integer, String> columns) {
        Set<String> values = new LinkedHashSet<>(columns.values());
        for (String key : List.of("customerName", "contactName", "contactPhone", "serviceInterest")) {
            if (!values.contains(key)) throw new IllegalArgumentException("Excel缺少必填列：" + displayName(key));
        }
    }

    private Map<String, String> readRow(Row row, Map<Integer, String> columns, DataFormatter formatter) {
        Map<String, String> result = emptyData();
        columns.forEach((index, key) -> result.put(key, formatter.formatCellValue(row.getCell(index)).trim()));
        return result;
    }

    private Map<String, String> normalize(Map<String, String> raw) {
        Map<String, String> data = new LinkedHashMap<>(raw);
        data.replaceAll((key, value) -> value == null ? "" : value.trim());

        // 重要程度映射：高/中/低 → 高意向/中意向/低意向
        String importance = data.remove("importanceLevel");
        if (importance != null && !importance.isBlank()) {
            data.put("customerLevel", switch (importance) {
                case "高" -> "高意向";
                case "中" -> "中意向";
                case "低" -> "低意向";
                default -> !importance.isBlank() ? importance : data.get("customerLevel");
            });
        }

        if (data.get("source").isBlank()) data.put("source", "Excel导入");
        if (data.get("customerLevel").isBlank()) data.put("customerLevel", "中意向");

        for (String dateKey : List.of("nextFollowDate", "publicSourceAt")) {
            data.put(dateKey, normalizeDateText(data.get(dateKey)));
        }
        return data;
    }

    private String normalizeDateText(String value) {
        if (value == null || value.isBlank()) return "";
        String text = value.trim().replace('/', '-').replace('.', '-');
        if (text.matches("^\\d{4}-\\d{1,2}-\\d{1,2}( \\d{1,2}:\\d{2}(:\\d{2})?)?$")) {
            String[] dateTime = text.split(" ", 2);
            String[] parts = dateTime[0].split("-");
            String date = parts[0] + "-" + String.format("%02d", Integer.parseInt(parts[1]))
                    + "-" + String.format("%02d", Integer.parseInt(parts[2]));
            return dateTime.length > 1 ? date + " " + normalizeTimeText(dateTime[1]) : date;
        }
        for (DateTimeFormatter formatter : List.of(
                DateTimeFormatter.ofPattern("M-d-yy H:mm"),
                DateTimeFormatter.ofPattern("M-d-yy H:mm:ss"),
                DateTimeFormatter.ofPattern("M-d-yyyy H:mm"),
                DateTimeFormatter.ofPattern("M-d-yyyy H:mm:ss"))) {
            try {
                return LocalDateTime.parse(text, formatter)
                        .format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
            } catch (DateTimeParseException ignored) {
            }
        }
        for (DateTimeFormatter formatter : List.of(
                DateTimeFormatter.ofPattern("M-d-yy"),
                DateTimeFormatter.ofPattern("M-d-yyyy"))) {
            try {
                return LocalDate.parse(text, formatter)
                        .format(DateTimeFormatter.ofPattern("yyyy-MM-dd"));
            } catch (DateTimeParseException ignored) {
            }
        }
        return "";
    }

    private String normalizeTimeText(String value) {
        String[] parts = value.split(":");
        String hour = String.format("%02d", Integer.parseInt(parts[0]));
        String minute = parts.length > 1 ? String.format("%02d", Integer.parseInt(parts[1])) : "00";
        String second = parts.length > 2 ? String.format("%02d", Integer.parseInt(parts[2])) : "00";
        return hour + ":" + minute + ":" + second;
    }

    private boolean isBlankRow(Row row, DataFormatter formatter) {
        for (Cell cell : row) {
            if (!formatter.formatCellValue(cell).trim().isEmpty()) return false;
        }
        return true;
    }

    private Map<String, String> emptyData() {
        Map<String, String> data = new LinkedHashMap<>();
        for (String key : HEADER_ALIASES.values()) data.put(key, "");
        return data;
    }

    private String duplicateKey(Map<String, String> data) {
        if (!data.get("creditCode").isBlank()) return "credit:" + data.get("creditCode");
        if (!data.get("contactPhone").isBlank()) return "phone:" + data.get("contactPhone");
        return data.get("customerName").isBlank() ? "" : "name:" + data.get("customerName");
    }

    private Object[] pairs(Map<String, String> data, Object... keysAndTail) {
        List<Object> args = new ArrayList<>();
        for (int i = 0; i < keysAndTail.length; i++) {
            Object value = keysAndTail[i];
            if (i == keysAndTail.length - 1 && value instanceof Long) {
                args.add(value);
            } else {
                String text = data.getOrDefault(String.valueOf(value), "");
                args.add(text);
                args.add(text);
            }
        }
        return args.toArray();
    }

    private String value(Map<String, Object> body, String key, String fallback) {
        if (body == null || body.get(key) == null || String.valueOf(body.get(key)).isBlank()) return fallback;
        return String.valueOf(body.get(key));
    }

    private Long number(Object value) {
        if (value == null) return null;
        return value instanceof Number number ? number.longValue() : Long.parseLong(String.valueOf(value));
    }

    private Object emptyToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private String cleanFileName(String value) {
        if (value == null) return "客户导入.xlsx";
        return value.replace("\\", "/").replaceAll("^.*/", "");
    }

    private boolean isManager(Map<String, Object> user) {
        return dataScopeService.canViewAll(user);
    }

    private String displayName(String key) {
        return Map.of(
                "customerName", "客户名称",
                "contactName", "联系人",
                "contactPhone", "联系电话",
                "serviceInterest", "意向业务",
                "source", "客户来源"
        ).getOrDefault(key, key);
    }

    private static Map<String, String> headerAliases() {
        Map<String, String> aliases = new LinkedHashMap<>();
        aliases.put("客户名称", "customerName");
        aliases.put("公司名称", "customerName");
        aliases.put("企业名称", "customerName");
        aliases.put("联系人", "contactName");
        aliases.put("联系电话", "contactPhone");
        aliases.put("手机号", "contactPhone");
        aliases.put("手机", "contactPhone");
        aliases.put("电话", "contactPhone");
        aliases.put("意向业务", "serviceInterest");
        aliases.put("认证项目", "serviceInterest");
        aliases.put("客户来源", "source");
        aliases.put("统一社会信用代码", "creditCode");
        aliases.put("信用代码", "creditCode");
        aliases.put("微信号", "wechat");
        aliases.put("地区", "region");
        aliases.put("行业", "industry");
        aliases.put("客户等级", "customerLevel");
        aliases.put("标签", "tags");
        aliases.put("重要程度", "importanceLevel");
        aliases.put("原私域负责人", "sourcePrivateOwner");
        aliases.put("来源私域人", "sourcePrivateOwner");
        aliases.put("前业务员", "sourcePrivateOwner");
        aliases.put("进入公海时间", "publicSourceAt");
        aliases.put("归入公海时间", "publicSourceAt");
        aliases.put("下次跟进日期", "nextFollowDate");
        aliases.put("备注", "remark");
        return aliases;
    }

    private record Validation(String status, String message, Long duplicateCustomerId) {}
}
