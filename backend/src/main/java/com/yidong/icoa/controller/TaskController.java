package com.yidong.icoa.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final ObjectMapper objectMapper;

    public TaskController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void ensureSchema() {
        addColumn("biz_task", "created_by", "bigint default null");
        addColumn("biz_task", "task_type", "varchar(64) default null");
        addColumn("biz_task", "source_module", "varchar(64) default null");
        addColumn("biz_task", "related_no", "varchar(100) default null");
        addColumn("biz_task", "customer_name", "varchar(200) default null");
        addColumn("biz_task", "next_reminder_date", "date default null");
        addColumn("biz_task", "handle_result", "varchar(32) default null");
        addColumn("biz_task", "handle_note", "varchar(1000) default null");
        addColumn("biz_task", "handled_at", "datetime default null");
        addColumn("biz_task", "handled_by", "bigint default null");
        addColumn("biz_task", "handled_by_name", "varchar(64) default null");
        addColumn("biz_task", "transfer_to_name", "varchar(64) default null");
        addColumn("biz_task", "archived", "tinyint not null default 0");
        addColumn("biz_task", "archived_at", "datetime default null");
        jdbcTemplate.execute("""
                create table if not exists biz_todo_state (
                  id bigint primary key auto_increment,
                  todo_key varchar(255) not null,
                  status varchar(32) not null default '待处理',
                  process_json text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  unique key uk_todo_state_key_user (todo_key, created_by),
                  index idx_todo_state_status (status)
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(
            @RequestParam(defaultValue = "false") boolean archived,
            HttpServletRequest request) {
        String taskScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "t", false);
        String projectScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "p", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select t.*, p.project_name
                from biz_task t
                left join biz_project p on p.id=t.project_id
                where t.deleted=0 and t.archived=? and (%s or (p.id is not null and %s))
                order by t.updated_at desc
                limit 200
                """.formatted(taskScope, projectScope), archived ? 1 : 0));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> t, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        jdbcTemplate.update("""
                insert into biz_task(project_id, task_name, task_type, source_module, related_no, customer_name,
                                     assignee_name, status, priority, due_date, next_reminder_date, result_note, remark, created_by)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                t.get("projectId"), t.get("taskName"), val(t, "taskType", ""), val(t, "sourceModule", ""),
                val(t, "relatedNo", ""), val(t, "customerName", ""), t.get("assigneeName"),
                val(t, "status", "待处理"), val(t, "priority", "中"), emptyToNull(t.get("dueDate")),
                emptyToNull(t.get("nextReminderDate")), val(t, "resultNote", ""), val(t, "remark", ""),
                dataScopeService.currentUserId(user));
        return ApiResponse.ok(null);
    }

    @PutMapping("/{id}/finish")
    public ApiResponse<Object> finish(@PathVariable Long id, HttpServletRequest request) {
        String taskScope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", false);
        jdbcTemplate.update("""
                update biz_task
                set status='已完成', handle_result='已处理并完结', finished_at=now(), handled_at=now(), archived=1, archived_at=now()
                where id=? and
                """ + taskScope, id);
        return ApiResponse.ok(null);
    }

    @PutMapping("/{id}/handle")
    public ApiResponse<Object> handle(@PathVariable Long id, @RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String taskScope = dataScopeService.scopeCondition(user, "", false);
        String result = String.valueOf(val(payload, "result", "跟进中"));
        String status = switch (result) {
            case "已处理并完结" -> "已完成";
            case "已处理待核实" -> "待核实";
            case "转他人处理" -> "已转派";
            default -> "跟进中";
        };
        boolean finished = "已处理并完结".equals(result) || Boolean.TRUE.equals(payload.get("finishTask"));
        boolean archived = "已处理并完结".equals(result) || Boolean.TRUE.equals(payload.get("archiveTask"));
        jdbcTemplate.update("""
                update biz_task
                set status=?,
                    handle_result=?,
                    handle_note=?,
                    result_note=?,
                    remark=?,
                    next_reminder_date=?,
                    transfer_to_name=?,
                    handled_by=?,
                    handled_by_name=?,
                    handled_at=now(),
                    finished_at=case when ?=1 then now() else null end,
                    archived=?,
                    archived_at=case when ?=1 then now() else null end
                where id=? and
                """ + taskScope,
                status, result, val(payload, "remark", ""), val(payload, "remark", ""), val(payload, "remark", ""),
                emptyToNull(payload.get("nextReminderDate")), val(payload, "transferToName", ""),
                dataScopeService.currentUserId(user), user.get("real_name"), finished ? 1 : 0, archived ? 1 : 0, archived ? 1 : 0, id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/todo-states")
    public ApiResponse<List<Map<String, Object>>> todoStates(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select todo_key todoKey, status, process_json processJson, updated_at updatedAt
                from biz_todo_state
                where created_by <=> ?
                order by updated_at desc
                limit 1000
                """, userId));
    }

    @PostMapping("/todo-states")
    public ApiResponse<Object> saveTodoState(@RequestBody Map<String, Object> payload, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String key = String.valueOf(val(payload, "todoKey", ""));
        if (key.isBlank()) return ApiResponse.badRequest("todoKey is required");
        String status = String.valueOf(val(payload, "status", "待处理"));
        String processJson = toJson(payload.get("processRows"));
        Long userId = dataScopeService.currentUserId(user);
        jdbcTemplate.update("""
                insert into biz_todo_state(todo_key, status, process_json, created_by, created_by_name)
                values(?,?,?,?,?)
                on duplicate key update status=values(status), process_json=values(process_json), updated_at=now()
                """, key, status, processJson, userId, user.get("real_name"));
        return ApiResponse.ok(null);
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? List.of() : value);
        } catch (JsonProcessingException e) {
            return "[]";
        }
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
