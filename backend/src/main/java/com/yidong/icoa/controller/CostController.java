package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/costs")
public class CostController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public CostController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumn("biz_cost", "created_by", "bigint default null");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(HttpServletRequest request) {
        String costScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "c", false);
        String projectScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "p", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select c.*, p.project_name
                from biz_cost c
                left join biz_project p on p.id=c.project_id
                where c.deleted=0 and (%s or (p.id is not null and %s))
                order by c.updated_at desc
                limit 200
                """.formatted(costScope, projectScope)));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> c, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        jdbcTemplate.update("""
                insert into biz_cost(project_id, cost_type, amount, payable_date, paid_date, payment_status, invoice_status, remark, created_by)
                values(?,?,?,?,?,?,?,?,?)
                """,
                c.get("projectId"), c.get("costType"), c.get("amount"), emptyToNull(c.get("payableDate")),
                emptyToNull(c.get("paidDate")), val(c, "paymentStatus", "未付款"),
                val(c, "invoiceStatus", "未开票"), val(c, "remark", ""), dataScopeService.currentUserId(user));
        return ApiResponse.ok(null);
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private void addColumn(String table, String column, String definition) {
        Integer tableExists = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.tables
                where table_schema = database() and table_name=?
                """, Integer.class, table);
        if (tableExists == null || tableExists == 0) return;
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*)
                from information_schema.columns
                where table_schema = database() and table_name=? and column_name=?
                """, Integer.class, table, column);
        if (exists == null || exists == 0) {
            jdbcTemplate.execute("alter table " + table + " add column " + column + " " + definition);
        }
    }
}
