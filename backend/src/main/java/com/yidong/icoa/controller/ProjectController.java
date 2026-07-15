package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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

import javax.servlet.http.HttpServletRequest;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    private static final Set<String> ALLOWED_ORDER_COLUMNS = Set.of(
        "updated_at", "created_at", "project_type", "project_name", "customer_name",
        "project_amount", "order_time", "planned_finish_date", "excel_seq", "id"
    );
    private static final Set<String> ALLOWED_ORDER_DIRECTIONS = Set.of("asc", "desc");

    private String validatedOrderBy(String orderBy) {
        if (orderBy == null || orderBy.isBlank()) return "updated_at desc";
        String[] parts = orderBy.trim().split("\\s+", 2);
        String column = parts[0].toLowerCase();
        String direction = parts.length > 1 ? parts[1].toLowerCase() : "desc";
        if (!ALLOWED_ORDER_COLUMNS.contains(column)) {
            return "updated_at desc";
        }
        if (!ALLOWED_ORDER_DIRECTIONS.contains(direction)) {
            direction = "desc";
        }
        return column + " " + direction;
    }

    public ProjectController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String projectType,
            @RequestParam(required = false) String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer quarter,
            @RequestParam(required = false) Integer month,
            HttpServletRequest request) {
        return ApiResponse.ok(projectRows(keyword, projectType, period, year, quarter, month, "updated_at desc", request));
    }

    @GetMapping("/{id}")
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), null, true);
        return ApiResponse.ok(jdbcTemplate.queryForMap("""
                select *,
                       (ifnull(project_amount,0)-ifnull(purchase_amount,0)) computed_net_sales_amount,
                       greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0) computed_unpaid_amount
                from biz_project
                where deleted=0 and id=? and %s
                """.formatted(scope), id));
    }

    @GetMapping("/export")
    public ResponseEntity<ByteArrayResource> export(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String projectType,
            @RequestParam(required = false) String period,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer quarter,
            @RequestParam(required = false) Integer month,
            HttpServletRequest request) throws Exception {
        List<Map<String, Object>> rows = projectRows(keyword, projectType, period, year, quarter, month, "project_type asc, excel_seq asc, order_time asc, id asc", request);
        byte[] content = buildWorkbook(rows);
        String filename = "项目台账_" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + ".xlsx";
        String encoded = URLEncoder.encode(filename, StandardCharsets.UTF_8).replace("+", "%20");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encoded)
                .contentLength(content.length)
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(new ByteArrayResource(content));
    }

    @PostMapping
    public ApiResponse<?> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Amounts amounts = amounts(p);
        jdbcTemplate.update("""
                insert into biz_project(project_no, excel_seq, project_name, project_type, customer_name, business_time, order_time,
                  contract_order_no, contract_order_name, contract_order_amount, contract_order_date,
                  project_amount, purchase_unit, purchase_amount, net_sales_amount, payment_time, payment_amount, unpaid_amount,
                  company_name, department_name, owner_name, status, current_stage, priority, start_date, planned_finish_date,
                  actual_finish_date, latest_progress, risk_note, remark, source_sheet, external_status, source_opportunity_id,
                  created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                val(p, "projectNo", nextProjectNo()), text(p, "excelSeq"), required(p, "projectName"), val(p, "projectType", "软著"),
                text(p, "customerName"), date(p, "businessTime"), date(p, "orderTime"),
                text(p, "contractOrderNo"), text(p, "contractOrderName"), number(p.get("contractOrderAmount")), date(p, "contractOrderDate"),
                amounts.projectAmount, text(p, "purchaseUnit"), amounts.purchaseAmount, amounts.netSalesAmount, date(p, "paymentTime"),
                amounts.paymentAmount, amounts.unpaidAmount, text(p, "companyName"), text(p, "departmentName"),
                val(p, "ownerName", dataScopeService.currentRealName(user)), val(p, "status", "进行中"),
                text(p, "currentStage"), val(p, "priority", "中"), date(p, "startDate"), date(p, "plannedFinishDate"),
                date(p, "actualFinishDate"), text(p, "latestProgress"), text(p, "riskNote"), text(p, "remark"),
                text(p, "sourceSheet"), text(p, "externalStatus"), longOrNull(p.get("sourceOpportunityId")),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        markOpportunityProject(p.get("sourceOpportunityId"), id);
        return ApiResponse.ok(Map.of("id", id, "message", "项目已创建"));
    }

    @PutMapping("/{id}")
    public ApiResponse<?> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, null, true);
        Amounts amounts = amounts(p);
        int updated = jdbcTemplate.update("""
                update biz_project set project_no=?, excel_seq=?, project_name=?, project_type=?, customer_name=?, business_time=?, order_time=?,
                  contract_order_no=?, contract_order_name=?, contract_order_amount=?, contract_order_date=?,
                  project_amount=?, purchase_unit=?, purchase_amount=?, net_sales_amount=?, payment_time=?, payment_amount=?, unpaid_amount=?,
                  company_name=?, department_name=?, owner_name=?, status=?, current_stage=?, priority=?, start_date=?, planned_finish_date=?,
                  actual_finish_date=?, latest_progress=?, risk_note=?, remark=?, source_sheet=?, external_status=?, source_opportunity_id=?
                where id=? and deleted=0 and %s
                """.formatted(scope),
                val(p, "projectNo", nextProjectNo()), text(p, "excelSeq"), required(p, "projectName"), val(p, "projectType", "软著"),
                text(p, "customerName"), date(p, "businessTime"), date(p, "orderTime"),
                text(p, "contractOrderNo"), text(p, "contractOrderName"), number(p.get("contractOrderAmount")), date(p, "contractOrderDate"),
                amounts.projectAmount, text(p, "purchaseUnit"), amounts.purchaseAmount, amounts.netSalesAmount, date(p, "paymentTime"),
                amounts.paymentAmount, amounts.unpaidAmount, text(p, "companyName"), text(p, "departmentName"),
                val(p, "ownerName", dataScopeService.currentRealName(user)), val(p, "status", "进行中"),
                text(p, "currentStage"), val(p, "priority", "中"), date(p, "startDate"), date(p, "plannedFinishDate"),
                date(p, "actualFinishDate"), text(p, "latestProgress"), text(p, "riskNote"), text(p, "remark"),
                text(p, "sourceSheet"), text(p, "externalStatus"), longOrNull(p.get("sourceOpportunityId")), id);
        if (updated == 0) {
            throw new IllegalArgumentException("项目不存在或无权修改");
        }
        return ApiResponse.ok(Map.of("message", "项目已更新"));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<?> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), null, true);
        int updated = jdbcTemplate.update("update biz_project set deleted=1 where id=? and deleted=0 and " + scope, id);
        if (updated == 0) {
            throw new IllegalArgumentException("项目不存在或无权删除");
        }
        return ApiResponse.ok(Map.of("message", "项目已删除"));
    }

    private List<Map<String, Object>> projectRows(String keyword, String projectType, String period, Integer year, Integer quarter,
                                                  Integer month, String orderBy, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), null, true);
        StringBuilder sql = new StringBuilder("""
                select *,
                       (ifnull(project_amount,0)-ifnull(purchase_amount,0)) computed_net_sales_amount,
                       greatest(ifnull(project_amount,0)-ifnull(payment_amount,0),0) computed_unpaid_amount
                from biz_project
                where deleted=0 and
                """).append(scope);
        List<Object> params = new ArrayList<>();
        if (keyword != null && !keyword.isBlank()) {
            sql.append(" and (project_name like ? or customer_name like ? or project_no like ? or owner_name like ?)");
            String like = "%" + keyword.trim() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (projectType != null && !projectType.isBlank() && !"全部".equals(projectType)) {
            sql.append(" and project_type=?");
            params.add(projectType.trim());
        }
        appendPeriodCondition(sql, params, period, year, quarter, month);
        sql.append(" order by ").append(validatedOrderBy(orderBy));
        return jdbcTemplate.queryForList(sql.toString(), params.toArray());
    }

    private void appendPeriodCondition(StringBuilder sql, List<Object> params, String period, Integer year, Integer quarter, Integer month) {
        if (period == null || period.isBlank() || "all".equalsIgnoreCase(period)) {
            return;
        }
        String dateExpr = "ifnull(order_time, date(updated_at))";
        if (year != null) {
            sql.append(" and year(").append(dateExpr).append(")=?");
            params.add(year);
        }
        if ("quarter".equalsIgnoreCase(period) && quarter != null) {
            sql.append(" and quarter(").append(dateExpr).append(")=?");
            params.add(quarter);
        }
        if ("month".equalsIgnoreCase(period) && month != null) {
            sql.append(" and month(").append(dateExpr).append(")=?");
            params.add(month);
        }
    }

    private byte[] buildWorkbook(List<Map<String, Object>> data) throws Exception {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("项目台账");
            String[] headers = {"序号", "客户名称", "项目名称", "商机时间", "落单时间", "合同/订单编号", "合同/订单名称",
                    "合同/订单金额", "签订日期", "项目金额", "供应商", "采购额", "净销售额", "回款时间", "回款金额",
                    "未回款金额", "项目进度", "负责人", "备注"};
            Row title = sheet.createRow(0);
            title.setHeightInPoints(28);
            Cell titleCell = title.createCell(0);
            titleCell.setCellValue("项目台账");
            titleCell.setCellStyle(titleStyle(workbook));
            sheet.addMergedRegion(new CellRangeAddress(0, 0, 0, headers.length - 1));

            Row header = sheet.createRow(1);
            header.setHeightInPoints(22);
            CellStyle headerStyle = headerStyle(workbook);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            CellStyle textStyle = textStyle(workbook);
            CellStyle moneyStyle = moneyStyle(workbook);
            CellStyle dateStyle = dateStyle(workbook);
            for (int i = 0; i < data.size(); i++) {
                Map<String, Object> item = data.get(i);
                Row row = sheet.createRow(i + 2);
                set(row, 0, value(item, "excel_seq", i + 1), textStyle);
                set(row, 1, item.get("customer_name"), textStyle);
                set(row, 2, item.get("project_name"), textStyle);
                set(row, 3, item.get("business_time"), dateStyle);
                set(row, 4, item.get("order_time"), dateStyle);
                set(row, 5, item.get("contract_order_no"), textStyle);
                set(row, 6, item.get("contract_order_name"), textStyle);
                set(row, 7, item.get("contract_order_amount"), moneyStyle);
                set(row, 8, item.get("contract_order_date"), dateStyle);
                set(row, 9, item.get("project_amount"), moneyStyle);
                set(row, 10, item.get("purchase_unit"), textStyle);
                set(row, 11, item.get("purchase_amount"), moneyStyle);
                set(row, 12, item.get("computed_net_sales_amount"), moneyStyle);
                set(row, 13, item.get("payment_time"), dateStyle);
                set(row, 14, item.get("payment_amount"), moneyStyle);
                set(row, 15, item.get("computed_unpaid_amount"), moneyStyle);
                set(row, 16, value(item, "current_stage", item.get("status")), textStyle);
                set(row, 17, item.get("owner_name"), textStyle);
                set(row, 18, item.get("remark"), textStyle);
            }
            int[] widths = {10, 28, 34, 14, 14, 18, 28, 16, 14, 14, 24, 14, 14, 14, 14, 14, 18, 14, 30};
            for (int i = 0; i < widths.length; i++) {
                sheet.setColumnWidth(i, widths[i] * 256);
            }
            sheet.createFreezePane(0, 2);
            workbook.write(out);
            return out.toByteArray();
        }
    }

    private String nextProjectNo() {
        return "P" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + String.format("%04d", System.currentTimeMillis() % 10000);
    }

    private Amounts amounts(Map<String, Object> p) {
        double projectAmount = number(p.get("projectAmount"));
        double purchaseAmount = number(p.get("purchaseAmount"));
        double paymentAmount = number(p.get("paymentAmount"));
        return new Amounts(projectAmount, purchaseAmount, projectAmount - purchaseAmount, paymentAmount, Math.max(projectAmount - paymentAmount, 0));
    }

    private Object required(Map<String, Object> data, String key) {
        String value = text(data, key);
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("项目名称不能为空");
        }
        return value;
    }

    private Object val(Map<String, Object> data, String key, Object defaultValue) {
        Object value = data.get(key);
        if (value == null || String.valueOf(value).isBlank()) return defaultValue;
        return value;
    }

    private String text(Map<String, Object> data, String key) {
        Object value = data.get(key);
        if (value == null) return null;
        String text = String.valueOf(value).trim();
        return text.isBlank() ? null : text;
    }

    private Object date(Map<String, Object> data, String key) {
        String value = text(data, key);
        return value == null ? null : value;
    }

    private double number(Object value) {
        if (value == null) return 0D;
        if (value instanceof Number number) return number.doubleValue();
        String text = String.valueOf(value).replace(",", "").replace("￥", "").replace("¥", "").replace("元", "").trim();
        if (text.isBlank()) return 0D;
        try {
            return Double.parseDouble(text);
        } catch (Exception e) {
            return 0D;
        }
    }

    private Object value(Map<String, Object> item, String key, Object fallback) {
        Object value = item.get(key);
        return value == null || String.valueOf(value).isBlank() ? fallback : value;
    }

    private void set(Row row, int index, Object value, CellStyle style) {
        Cell cell = row.createCell(index);
        if (value instanceof Number number) {
            cell.setCellValue(number.doubleValue());
        } else if (value instanceof BigDecimal decimal) {
            cell.setCellValue(decimal.doubleValue());
        } else {
            cell.setCellValue(value == null ? "" : String.valueOf(value));
        }
        cell.setCellStyle(style);
    }

    private CellStyle titleStyle(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        style.setAlignment(HorizontalAlignment.CENTER);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        Font font = workbook.createFont();
        font.setBold(true);
        font.setFontHeightInPoints((short) 16);
        style.setFont(font);
        return style;
    }

    private CellStyle headerStyle(Workbook workbook) {
        CellStyle style = bordered(workbook);
        style.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setAlignment(HorizontalAlignment.CENTER);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        Font font = workbook.createFont();
        font.setColor(IndexedColors.WHITE.getIndex());
        font.setBold(true);
        style.setFont(font);
        return style;
    }

    private CellStyle textStyle(Workbook workbook) {
        CellStyle style = bordered(workbook);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        style.setWrapText(true);
        return style;
    }

    private CellStyle moneyStyle(Workbook workbook) {
        CellStyle style = bordered(workbook);
        style.setDataFormat(workbook.createDataFormat().getFormat("￥#,##0.00"));
        return style;
    }

    private CellStyle dateStyle(Workbook workbook) {
        CellStyle style = bordered(workbook);
        style.setDataFormat(workbook.createDataFormat().getFormat("yyyy-mm-dd"));
        return style;
    }

    private CellStyle bordered(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        return style;
    }

    private Object longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private void markOpportunityProject(Object opportunityId, Long projectId) {
        Object id = longOrNull(opportunityId);
        if (id == null || projectId == null) return;
        jdbcTemplate.update("update biz_opportunity set converted_project_id=?, archived=1, stage='已赢单' where id=? and deleted=0", projectId, id);
    }

    private record Amounts(double projectAmount, double purchaseAmount, double netSalesAmount, double paymentAmount, double unpaidAmount) {}
}


