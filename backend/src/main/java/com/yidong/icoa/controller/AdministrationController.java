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

import javax.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/administration")
public class AdministrationController {
    private static final List<String> CATEGORIES = List.of("VEHICLE", "REIMBURSEMENT", "TRAVEL", "SEAL", "SUPPLIES", "EXPRESS", "VISITOR");
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public AdministrationController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping("/requests")
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(required = false) String category,
                                                       @RequestParam(required = false) String status,
                                                       @RequestParam(required = false) String keyword,
                                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        StringBuilder sql = new StringBuilder("select * from biz_administration_request where deleted=0");
        List<Object> params = new ArrayList<>();
        if (!dataScopeService.canViewAll(user)) {
            sql.append(" and applicant_id=?");
            params.add(dataScopeService.currentUserId(user));
        }
        if (category != null && !category.isBlank() && CATEGORIES.contains(category)) {
            sql.append(" and category=?");
            params.add(category);
        }
        if (status != null && !status.isBlank()) {
            sql.append(" and status=?");
            params.add(status.trim());
        }
        if (keyword != null && !keyword.isBlank()) {
            sql.append(" and (request_no like ? or title like ? or applicant_name like ? or department like ? or description like ?)");
            String like = "%" + keyword.trim() + "%";
            for (int i = 0; i < 5; i++) params.add(like);
        }
        sql.append(" order by updated_at desc, id desc limit 1000");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), params.toArray()));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.canViewAll(user) ? "1=1" : "applicant_id=" + dataScopeService.currentUserId(user);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("pending", count("status not in ('已完成','已归档','已取消','已驳回')", scope));
        result.put("todayVehicle", count("category='VEHICLE' and expected_date=current_date", scope));
        result.put("reimbursementAmount", decimal("category='REIMBURSEMENT' and date_format(apply_date,'%Y-%m')=date_format(current_date,'%Y-%m')", scope));
        result.put("completed", count("status in ('已完成','已归档') and date_format(updated_at,'%Y-%m')=date_format(current_date,'%Y-%m')", scope));
        result.put("total", count("date_format(apply_date,'%Y-%m')=date_format(current_date,'%Y-%m')", scope));
        result.put("categoryCounts", jdbcTemplate.queryForList("select category, count(*) total from biz_administration_request where deleted=0 and " + scope + " group by category"));
        return ApiResponse.ok(result);
    }

    @PostMapping("/requests")
    public ApiResponse<Map<String, Object>> create(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String category = requiredCategory(body.get("category"));
        String title = required(body.get("title"), "请填写申请主题");
        String requestNo = "XZ" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE) + String.format("%06d", System.nanoTime() % 1_000_000);
        jdbcTemplate.update("""
                insert into biz_administration_request(request_no, category, title, applicant_id, applicant_name, department,
                  apply_date, expected_date, amount, description, status, current_node, related_biz_type, related_biz_id, remark)
                values(?,?,?,?,?,?,current_date,?,?,?,?,?,?,?,?)
                """,
                requestNo, category, title, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user), text(body.get("department")),
                date(body.get("expectedDate")), number(body.get("amount")), text(body.get("description")), "待审批", "部门审批",
                text(body.get("relatedBizType")), longOrNull(body.get("relatedBizId")), text(body.get("remark")));
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        return ApiResponse.ok(Map.of("id", id == null ? 0L : id, "requestNo", requestNo));
    }

    @PutMapping("/requests/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        requireEditable(id, request);
        int updated = jdbcTemplate.update("""
                update biz_administration_request set category=?, title=?, department=?, expected_date=?, amount=?, description=?,
                  related_biz_type=?, related_biz_id=?, remark=? where id=? and deleted=0
                """,
                requiredCategory(body.get("category")), required(body.get("title"), "请填写申请主题"), text(body.get("department")),
                date(body.get("expectedDate")), number(body.get("amount")), text(body.get("description")), text(body.get("relatedBizType")),
                longOrNull(body.get("relatedBizId")), text(body.get("remark")), id);
        if (updated == 0) throw new IllegalArgumentException("行政申请不存在");
        return ApiResponse.ok(Map.of("message", "行政申请已更新"));
    }

    @PostMapping("/requests/{id}/transition")
    public ApiResponse<Object> transition(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!dataScopeService.canViewAll(user)) throw new IllegalArgumentException("当前账号无权处理行政事项");
        String status = required(body.get("status"), "请选择处理状态");
        String currentNode = text(body.get("currentNode"));
        if (currentNode == null) currentNode = status;
        int updated = jdbcTemplate.update("""
                update biz_administration_request set status=?, current_node=?, handler_name=?, remark=concat_ws('\n',remark,?)
                where id=? and deleted=0
                """, status, currentNode, dataScopeService.currentRealName(user), text(body.get("remark")), id);
        if (updated == 0) throw new IllegalArgumentException("行政申请不存在");
        return ApiResponse.ok(Map.of("message", "行政事项状态已更新"));
    }

    @DeleteMapping("/requests/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!dataScopeService.canViewAll(user)) throw new IllegalArgumentException("当前账号无权删除行政事项");
        int updated = jdbcTemplate.update("update biz_administration_request set deleted=1 where id=? and deleted=0", id);
        if (updated == 0) throw new IllegalArgumentException("行政申请不存在");
        return ApiResponse.ok(Map.of("message", "行政申请已删除"));
    }

    private long count(String condition, String scope) {
        Long value = jdbcTemplate.queryForObject("select count(*) from biz_administration_request where deleted=0 and " + scope + " and " + condition, Long.class);
        return value == null ? 0 : value;
    }

    private BigDecimal decimal(String condition, String scope) {
        BigDecimal value = jdbcTemplate.queryForObject("select ifnull(sum(amount),0) from biz_administration_request where deleted=0 and " + scope + " and " + condition, BigDecimal.class);
        return value == null ? BigDecimal.ZERO : value;
    }

    private void requireEditable(Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (dataScopeService.canViewAll(user)) return;
        Integer count = jdbcTemplate.queryForObject("select count(*) from biz_administration_request where id=? and applicant_id=? and deleted=0 and status in ('待审批','已驳回')", Integer.class, id, dataScopeService.currentUserId(user));
        if (count == null || count == 0) throw new IllegalArgumentException("仅可修改本人待审批或已驳回的申请");
    }

    private String requiredCategory(Object value) {
        String category = required(value, "请选择行政事项类型");
        if (!CATEGORIES.contains(category)) throw new IllegalArgumentException("行政事项类型不正确");
        return category;
    }

    private String required(Object value, String message) {
        String result = text(value);
        if (result == null) throw new IllegalArgumentException(message);
        return result;
    }

    private String text(Object value) {
        if (value == null) return null;
        String result = String.valueOf(value).trim();
        return result.isBlank() ? null : result;
    }

    private BigDecimal number(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return BigDecimal.ZERO;
        try { return new BigDecimal(String.valueOf(value).replace(",", "").trim()); }
        catch (Exception ignored) { return BigDecimal.ZERO; }
    }

    private LocalDate date(Object value) {
        String result = text(value);
        if (result == null) return null;
        try { return LocalDate.parse(result); }
        catch (Exception ignored) { return null; }
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try { return Long.parseLong(String.valueOf(value)); }
        catch (Exception ignored) { return null; }
    }
}
