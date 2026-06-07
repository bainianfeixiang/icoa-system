package com.yidong.icoa.service;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStream;
import java.sql.Statement;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class ProjectExcelSyncService {
    private static final List<String> TYPES = List.of("认证", "软著", "论文", "专利", "其他");

    private final JdbcTemplate jdbcTemplate;
    private final DataFormatter dataFormatter = new DataFormatter(Locale.CHINA);

    @Value("${icoa.excel-staging-dir:${user.home}/icoa-system/excel-staging}")
    private String stagingDir;

    public ProjectExcelSyncService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Map<String, Object>> files() {
        scanFiles();
        return jdbcTemplate.queryForList("""
                select id, file_name, file_size, file_time, uploaded_at, sync_status, synced_at, message
                from biz_excel_staging_file
                order by uploaded_at desc
                limit 100
                """);
    }

    public List<Map<String, Object>> logs() {
        return jdbcTemplate.queryForList("""
                select id, file_name, started_at, finished_at, status, total_rows, inserted_rows,
                       updated_rows, skipped_rows, failed_rows, message
                from biz_excel_sync_log
                order by started_at desc
                limit 100
                """);
    }

    public Map<String, Object> upload(MultipartFile file) throws Exception {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("上传文件不能为空");
        }
        String original = Optional.ofNullable(file.getOriginalFilename()).orElse("");
        String lower = original.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls")) {
            throw new IllegalArgumentException("请上传 xls 或 xlsx 格式的 Excel 文件");
        }
        Files.createDirectories(Path.of(stagingDir));
        String ext = lower.endsWith(".xls") ? ".xls" : ".xlsx";
        String fileName = "project-tracking-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss")) + ext;
        Path target = Path.of(stagingDir, fileName).toAbsolutePath().normalize();
        file.transferTo(target);
        long size = Files.size(target);
        LocalDateTime fileTime = LocalDateTime.ofInstant(Files.getLastModifiedTime(target).toInstant(), ZoneId.systemDefault());
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            var ps = connection.prepareStatement(
                    "insert into biz_excel_staging_file(file_name,file_path,file_size,file_time) values(?,?,?,?)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, fileName);
            ps.setString(2, target.toString());
            ps.setLong(3, size);
            ps.setObject(4, fileTime);
            return ps;
        }, keyHolder);
        Number id = keyHolder.getKey();
        return Map.of("id", id == null ? 0L : id.longValue(), "fileName", fileName, "fileSize", size);
    }

    public StagingFile getFile(Long id) {
        Map<String, Object> file = jdbcTemplate.queryForMap("select * from biz_excel_staging_file where id=?", id);
        Path path = Path.of(String.valueOf(file.get("file_path"))).normalize();
        Path base = Path.of(stagingDir).toAbsolutePath().normalize();
        Path absolute = path.toAbsolutePath().normalize();
        if (!absolute.startsWith(base) || !Files.isRegularFile(absolute)) {
            throw new IllegalArgumentException("文件不存在或路径非法");
        }
        return new StagingFile(String.valueOf(file.get("file_name")), absolute);
    }

    public Map<String, Object> syncLatest() throws Exception {
        scanFiles();
        List<Map<String, Object>> files = jdbcTemplate.queryForList("select * from biz_excel_staging_file where sync_status <> '同步成功' order by uploaded_at desc limit 1");
        if (files.isEmpty()) {
            return Map.of("message", "暂无待同步的中转站 Excel 文件", "inserted", 0, "updated", 0, "failed", 0, "skipped", 0, "total", 0);
        }
        return syncFile(((Number) files.get(0).get("id")).longValue());
    }

    public Map<String, Object> syncFile(Long id) throws Exception {
        Map<String, Object> file = jdbcTemplate.queryForMap("select * from biz_excel_staging_file where id=?", id);
        String fileName = String.valueOf(file.get("file_name"));
        String filePath = String.valueOf(file.get("file_path"));
        jdbcTemplate.update("insert into biz_excel_sync_log(file_name,file_path,status) values(?,?,?)", fileName, filePath, "运行中");
        Long logId = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        SyncStat stat = new SyncStat();
        String status = "同步成功";
        try (InputStream in = Files.newInputStream(Path.of(filePath)); Workbook workbook = WorkbookFactory.create(in)) {
            for (int i = 0; i < workbook.getNumberOfSheets(); i++) {
                Sheet sheet = workbook.getSheetAt(i);
                String type = typeFromSheet(sheet.getSheetName());
                if (type == null) continue;
                importSheet(sheet, type, stat);
            }
            if (stat.failed > 0) {
                status = "部分成功";
            }
        } catch (Exception e) {
            status = "同步失败";
            stat.addError("文件读取失败：" + e.getMessage());
            throw e;
        } finally {
            String message = stat.message();
            jdbcTemplate.update("update biz_excel_sync_log set finished_at=now(), status=?, total_rows=?, inserted_rows=?, updated_rows=?, skipped_rows=?, failed_rows=?, message=? where id=?",
                    status, stat.total, stat.inserted, stat.updated, stat.skipped, stat.failed, message, logId);
            jdbcTemplate.update("update biz_excel_staging_file set sync_status=?, synced_at=now(), message=? where id=?", status, message, id);
        }
        return Map.of("fileName", fileName, "total", stat.total, "inserted", stat.inserted, "updated", stat.updated, "skipped", stat.skipped, "failed", stat.failed, "message", stat.message());
    }

    public void scanFiles() {
        try {
            Files.createDirectories(Path.of(stagingDir));
            try (var stream = Files.list(Path.of(stagingDir))) {
                stream.filter(Files::isRegularFile)
                        .filter(path -> {
                            String name = path.getFileName().toString().toLowerCase(Locale.ROOT);
                            return name.endsWith(".xls") || name.endsWith(".xlsx");
                        })
                        .forEach(this::registerStagingFileIfNeeded);
            }
        } catch (Exception ignored) {
        }
    }

    private void registerStagingFileIfNeeded(Path path) {
        try {
            String name = path.getFileName().toString();
            Long exists = jdbcTemplate.queryForObject("select count(*) from biz_excel_staging_file where file_name=?", Long.class, name);
            if (exists != null && exists > 0) return;
            long size = Files.size(path);
            LocalDateTime fileTime = LocalDateTime.ofInstant(Files.getLastModifiedTime(path).toInstant(), ZoneId.systemDefault());
            jdbcTemplate.update("insert into biz_excel_staging_file(file_name,file_path,file_size,file_time) values(?,?,?,?)", name, path.toString(), size, fileTime);
        } catch (Exception ignored) {
        }
    }

    private void importSheet(Sheet sheet, String type, SyncStat stat) {
        if (sheet.getPhysicalNumberOfRows() < 2) return;
        int headerRowNum = findHeaderRow(sheet);
        if (headerRowNum < 0) {
            stat.skipped += Math.max(0, sheet.getPhysicalNumberOfRows() - 1);
            stat.addError(sheet.getSheetName() + "：未识别到项目表头");
            return;
        }
        Map<String, Integer> columns = headerMap(sheet.getRow(headerRowNum));
        for (int r = headerRowNum + 1; r <= sheet.getLastRowNum(); r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;
            String projectName = firstNonBlank(row, columns, "项目名称", "名称", "论文题目", "软著名称", "专利名称", "认证名称", "业务名称");
            String customer = firstNonBlank(row, columns, "客户名称", "客户", "公司", "所属公司", "企业名称", "认证公司");
            if (projectName.isBlank() && customer.isBlank()) {
                stat.skipped++;
                continue;
            }
            stat.total++;
            try {
                importRow(sheet, type, columns, row, r, projectName, customer, stat);
            } catch (Exception e) {
                stat.failed++;
                stat.addError(sheet.getSheetName() + " 第" + (r + 1) + "行：" + e.getMessage());
            }
        }
    }

    private void importRow(Sheet sheet, String type, Map<String, Integer> columns, Row row, int rowIndex, String projectName, String customer, SyncStat stat) {
        String excelSeq = firstNonBlank(row, columns, "序号", "编号", "项目编号");
        String no = normalizeProjectNo(type, excelSeq, rowIndex);
        if (projectName.isBlank()) projectName = customer + "-" + type;
        String businessTime = firstNonBlank(row, columns, "商机时间", "商机日期");
        String orderTime = firstNonBlank(row, columns, "落单时间", "落单日期", "下单时间");
        String projectAmountText = firstNonBlank(row, columns, "项目金额", "合同金额", "销售金额", "订单金额");
        String purchaseUnit = firstNonBlank(row, columns, "采购单位", "供应商", "采购方");
        String purchaseAmountText = firstNonBlank(row, columns, "采购额", "采购金额", "成本金额");
        String paymentTime = firstNonBlank(row, columns, "回款时间", "回款日期");
        String paymentAmountText = firstNonBlank(row, columns, "回款金额", "已回款金额", "已收款");
        String stage = firstNonBlank(row, columns, "项目进度", "当前阶段", "阶段", "进度", "当前进展", "状态");
        String owner = firstNonBlank(row, columns, "负责人", "责任人", "跟进人");
        String remark = firstNonBlank(row, columns, "备注", "说明");

        double projectAmount = moneyValue(projectAmountText);
        double purchaseAmount = moneyValue(purchaseAmountText);
        double paymentAmount = moneyValue(paymentAmountText);
        double netSalesAmount = projectAmount - purchaseAmount;
        double unpaidAmount = Math.max(projectAmount - paymentAmount, 0);

        Long exists = jdbcTemplate.queryForObject("""
                select count(*)
                from biz_project
                where deleted=0 and (project_no=? or (project_type=? and ifnull(customer_name,'')=? and project_name=?))
                """, Long.class, no, type, customer, projectName);
        if (exists != null && exists > 0) {
            jdbcTemplate.update("""
                    update biz_project
                    set excel_seq=?, project_name=?, project_type=?, customer_name=?, business_time=?, order_time=?, project_amount=?,
                        purchase_unit=?, purchase_amount=?, net_sales_amount=?, payment_time=?, payment_amount=?, unpaid_amount=?,
                        company_name=?, current_stage=?, latest_progress=?, owner_name=?, remark=?, source_sheet=?, external_status=?
                    where deleted=0 and (project_no=? or (project_type=? and ifnull(customer_name,'')=? and project_name=?))
                    """,
                    cleanSeq(excelSeq), projectName, type, customer, parseDate(businessTime), parseDate(orderTime), projectAmount,
                    purchaseUnit, purchaseAmount, netSalesAmount, parseDate(paymentTime), paymentAmount, unpaidAmount,
                    customer, stage, stage, owner, remark, sheet.getSheetName(), stage, no, type, customer, projectName);
            stat.updated++;
        } else {
            jdbcTemplate.update("insert into biz_project(project_no, excel_seq, project_name, project_type, customer_name, business_time, order_time, project_amount, purchase_unit, purchase_amount, net_sales_amount, payment_time, payment_amount, unpaid_amount, company_name, owner_name, status, current_stage, priority, latest_progress, remark, source_sheet, external_status) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    no, cleanSeq(excelSeq), projectName, type, customer, parseDate(businessTime), parseDate(orderTime), projectAmount, purchaseUnit, purchaseAmount, netSalesAmount, parseDate(paymentTime), paymentAmount, unpaidAmount, customer, owner, "进行中", stage, "中", stage, remark, sheet.getSheetName(), stage);
            stat.inserted++;
        }
    }

    private Map<String, Integer> headerMap(Row row) {
        Map<String, Integer> map = new HashMap<>();
        if (row == null) return map;
        for (Cell cell : row) {
            String key = normalizeHeader(text(cell));
            if (!key.isBlank()) map.put(key, cell.getColumnIndex());
        }
        return map;
    }

    private String firstNonBlank(Row row, Map<String, Integer> cols, String... names) {
        for (String name : names) {
            Integer idx = cols.get(normalizeHeader(name));
            if (idx != null) {
                String value = text(row.getCell(idx)).trim();
                if (!value.isBlank()) return value;
            }
        }
        return "";
    }

    private String typeFromSheet(String sheetName) {
        String normalized = sheetName == null ? "" : sheetName.trim();
        for (String type : TYPES) if (normalized.contains(type)) return type;
        if (normalized.contains("体系") || normalized.contains("证书")) return "认证";
        if (normalized.contains("著作权")) return "软著";
        if (normalized.contains("文章") || normalized.contains("期刊")) return "论文";
        if (normalized.contains("发明") || normalized.contains("实用新型")) return "专利";
        if (normalized.contains("项目") || normalized.contains("台账")) return "其他";
        return null;
    }

    private String normalizeProjectNo(String type, String rawNo, int rowIndex) {
        String prefix = switch (type) {
            case "认证" -> "RZ";
            case "软著" -> "RZHU";
            case "论文" -> "LW";
            case "专利" -> "ZL";
            default -> "QT";
        };
        String body = rawNo == null ? "" : rawNo.replaceAll("\\.0$", "").trim();
        if (body.isBlank()) body = String.valueOf(System.currentTimeMillis()) + rowIndex;
        String value = (prefix + "-" + body).replaceAll("\\s+", "");
        return value.length() > 64 ? value.substring(0, 64) : value;
    }

    private String cleanSeq(String rawNo) {
        if (rawNo == null) return "";
        String value = rawNo.replaceAll("\\.0$", "").trim();
        return value.length() > 64 ? value.substring(0, 64) : value;
    }

    private Object parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        String text = value.trim();
        List<DateTimeFormatter> formats = List.of(
                DateTimeFormatter.ofPattern("yyyy-MM-dd"),
                DateTimeFormatter.ofPattern("yyyy/M/d"),
                DateTimeFormatter.ofPattern("yyyy.MM.dd"),
                DateTimeFormatter.ofPattern("yyyy年M月d日")
        );
        for (DateTimeFormatter format : formats) {
            try {
                return LocalDate.parse(text, format).toString();
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private double moneyValue(String value) {
        if (value == null || value.isBlank()) return 0D;
        String clean = value.replace("￥", "").replace("¥", "").replace("元", "").replace(",", "").trim();
        try {
            return Double.parseDouble(clean);
        } catch (Exception e) {
            return 0D;
        }
    }

    private String text(Cell cell) {
        if (cell == null) return "";
        if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            return cell.getLocalDateTimeCellValue().toLocalDate().toString();
        }
        return dataFormatter.formatCellValue(cell);
    }

    private String normalizeHeader(String value) {
        return value == null ? "" : value.replaceAll("\\s+", "").trim();
    }

    private int findHeaderRow(Sheet sheet) {
        int first = sheet.getFirstRowNum();
        int last = Math.min(sheet.getLastRowNum(), first + 12);
        for (int i = first; i <= last; i++) {
            Row row = sheet.getRow(i);
            Map<String, Integer> columns = headerMap(row);
            if (hasAny(columns, "项目名称", "名称", "论文题目", "软著名称", "专利名称", "认证名称", "业务名称")
                    && hasAny(columns, "客户名称", "客户", "公司", "所属公司", "企业名称", "认证公司", "序号", "编号", "项目编号")) {
                return i;
            }
        }
        return -1;
    }

    private boolean hasAny(Map<String, Integer> columns, String... names) {
        for (String name : names) {
            if (columns.containsKey(normalizeHeader(name))) return true;
        }
        return false;
    }

    static class SyncStat {
        int total = 0;
        int inserted = 0;
        int updated = 0;
        int skipped = 0;
        int failed = 0;
        final List<String> errors = new ArrayList<>();

        void addError(String error) {
            if (errors.size() < 20) errors.add(error);
        }

        String message() {
            if (errors.isEmpty()) return "同步完成";
            return String.join("; ", errors);
        }
    }

    public record StagingFile(String fileName, Path path) {}
}
