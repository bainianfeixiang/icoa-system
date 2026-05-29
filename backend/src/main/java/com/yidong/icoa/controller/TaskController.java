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
@RequestMapping("/api/tasks")
public class TaskController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public TaskController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumn("biz_task", "created_by", "bigint default null");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(HttpServletRequest request) {
        String taskScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "t", false);
        String projectScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "p", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select t.*, p.project_name
                from biz_task t
                left join biz_project p on p.id=t.project_id
                where t.deleted=0 and (%s or (p.id is not null and %s))
                order by t.updated_at desc
                limit 200
                """.formatted(taskScope, projectScope)));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> t, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        jdbcTemplate.update("""
                insert into biz_task(project_id, task_name, assignee_name, status, priority, due_date, result_note, remark, created_by)
                values(?,?,?,?,?,?,?,?,?)
                """,
                t.get("projectId"), t.get("taskName"), t.get("assigneeName"), val(t, "status", "待处理"),
                val(t, "priority", "中"), emptyToNull(t.get("dueDate")), val(t, "resultNote", ""),
                val(t, "remark", ""), dataScopeService.currentUserId(user));
        return ApiResponse.ok(null);
    }

    @PutMapping("/{id}/finish")
    public ApiResponse<Object> finish(@PathVariable Long id, HttpServletRequest request) {
        String taskScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        jdbcTemplate.update("update biz_task set status='已完成', finished_at=now() where id=? and " + taskScope, id);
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
