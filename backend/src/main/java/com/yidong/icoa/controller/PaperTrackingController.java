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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/papers")
public class PaperTrackingController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public PaperTrackingController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword, HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select *
                from biz_paper_tracking
                where deleted=0 and (
                """ + scope + """
                  ) and (ifnull(customer_name,'') like ? or paper_title like ? or ifnull(journal_name,'') like ?)
                order by updated_at desc
                limit 500
                """, like, like, like));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(HttpServletRequest request) {
        String scope = " and " + dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        Map<String, Object> data = new HashMap<>();
        data.put("total", count("select count(*) from biz_paper_tracking where deleted=0" + scope));
        data.put("writing", count("select count(*) from biz_paper_tracking where deleted=0" + scope + " and current_progress in ('选题中','撰写中','初稿完成')"));
        data.put("accepted", count("select count(*) from biz_paper_tracking where deleted=0" + scope + " and acceptance_status in ('已收到','已上传')"));
        data.put("published", count("select count(*) from biz_paper_tracking where deleted=0" + scope + " and publish_date is not null"));
        data.put("indexed", count("select count(*) from biz_paper_tracking where deleted=0" + scope + " and indexed_status='已检索'"));
        data.put("notIndexed", count("select count(*) from biz_paper_tracking where deleted=0" + scope + " and indexed_status <> '已检索'"));
        return ApiResponse.ok(data);
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String no = val(p, "paperNo", "PA" + System.currentTimeMillis()).toString();
        jdbcTemplate.update("""
                insert into biz_paper_tracking(
                  paper_no, customer_name, business_time, order_time, paper_title, author_info, journal_name, journal_level,
                  acceptance_status, publish_date, indexed_status, current_progress, owner_name, remark, created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(p, "customerName", ""), emptyToNull(p.get("businessTime")), emptyToNull(p.get("orderTime")),
                val(p, "paperTitle", ""), val(p, "authorInfo", ""), val(p, "journalName", ""), val(p, "journalLevel", ""),
                val(p, "acceptanceStatus", "未收到"), emptyToNull(p.get("publishDate")), val(p, "indexedStatus", "未检索"),
                val(p, "currentProgress", "撰写中"), val(p, "ownerName", dataScopeService.currentRealName(user)), val(p, "remark", ""),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_paper_tracking where paper_no=? order by id desc limit 1", Long.class, no);
        return ApiResponse.ok(Map.of("id", id, "paperNo", no));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "", true);
        // 读取现有记录，未传入的字段保留原值
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_paper_tracking where id=? and deleted=0 and (" + scope + ")", id);
        jdbcTemplate.update("""
                update biz_paper_tracking
                set customer_name=?, business_time=?, order_time=?, paper_title=?, author_info=?, journal_name=?,
                    journal_level=?, acceptance_status=?, publish_date=?, indexed_status=?, current_progress=?, owner_name=?, remark=?
                where id=? and (
                """ + scope + """
                )
                """,
                val(p, "customerName", str(existing, "customer_name")),
                p.containsKey("businessTime") ? emptyToNull(p.get("businessTime")) : existing.get("business_time"),
                p.containsKey("orderTime") ? emptyToNull(p.get("orderTime")) : existing.get("order_time"),
                val(p, "paperTitle", str(existing, "paper_title")),
                val(p, "authorInfo", str(existing, "author_info")),
                val(p, "journalName", str(existing, "journal_name")),
                val(p, "journalLevel", str(existing, "journal_level")),
                val(p, "acceptanceStatus", str(existing, "acceptance_status")),
                p.containsKey("publishDate") ? emptyToNull(p.get("publishDate")) : existing.get("publish_date"),
                val(p, "indexedStatus", str(existing, "indexed_status")),
                val(p, "currentProgress", str(existing, "current_progress")),
                val(p, "ownerName", str(existing, "owner_name")),
                val(p, "remark", str(existing, "remark")), id);
        return ApiResponse.ok(null);
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        jdbcTemplate.update("update biz_paper_tracking set deleted=1 where id=? and " + scope, id);
        return ApiResponse.ok(null);
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }
}
