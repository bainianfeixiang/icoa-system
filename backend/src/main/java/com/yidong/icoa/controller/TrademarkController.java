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

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trademarks")
public class TrademarkController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public TrademarkController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_trademark_tracking (
                  id bigint primary key auto_increment,
                  trademark_no varchar(64) not null unique,
                  project_id bigint default null,
                  customer_name varchar(200) default null,
                  belong_company varchar(200) default null,
                  applicant_name varchar(200) default null,
                  trademark_name varchar(200) not null,
                  trademark_type varchar(64) default null,
                  trademark_class varchar(100) default null,
                  agency_name varchar(200) default null,
                  customer_contact varchar(100) default null,
                  customer_phone varchar(100) default null,
                  application_no varchar(100) default null,
                  registration_no varchar(100) default null,
                  order_amount decimal(12,2) default 0,
                  purchase_amount decimal(12,2) default 0,
                  net_sales_amount decimal(12,2) default 0,
                  payment_amount decimal(12,2) default 0,
                  unpaid_amount decimal(12,2) default 0,
                  payment_status varchar(32) default '未回款',
                  current_progress varchar(64) default '资料收集',
                  status varchar(32) default '进行中',
                  archive_status varchar(32) default '未上传',
                  submit_date date default null,
                  acceptance_date date default null,
                  finish_date date default null,
                  owner_name varchar(64) default null,
                  remark varchar(1000) default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_trademark_customer (customer_name),
                  index idx_trademark_name (trademark_name),
                  index idx_trademark_progress (current_progress),
                  index idx_trademark_project (project_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('trademark:view','商标跟踪查看','menu',null,'GET:/api/trademarks/**',61),
                ('trademark:write','商标跟踪维护','button','trademark:view','POST:/api/trademarks/**;PUT:/api/trademarks/**;DELETE:/api/trademarks/**',62)
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code in ('trademark:view','trademark:write')");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) values ('super_admin','trademark:view'),('super_admin','trademark:write'),('operation_manager','trademark:view'),('operation_manager','trademark:write')");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "") String keyword, HttpServletRequest request) {
        String like = "%" + keyword + "%";
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "t", true);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select t.*,
                       (select count(*) from biz_business_file f where f.biz_type='TRADEMARK' and f.biz_id=t.id and f.deleted=0) file_count,
                       (select count(*) from biz_business_file f where f.biz_type='TRADEMARK' and f.biz_id=t.id and f.deleted=0 and f.file_category in ('证书/完成文件','注册证')) certificate_file_count
                from biz_trademark_tracking t
                where t.deleted=0 and %s
                  and (ifnull(t.trademark_no,'') like ?
                    or ifnull(t.customer_name,'') like ?
                    or ifnull(t.applicant_name,'') like ?
                    or ifnull(t.trademark_name,'') like ?
                    or ifnull(t.trademark_class,'') like ?
                    or ifnull(t.agency_name,'') like ?
                    or ifnull(t.application_no,'') like ?
                    or ifnull(t.registration_no,'') like ?)
                order by t.updated_at desc
                limit 500
                """.formatted(scope), like, like, like, like, like, like, like, like));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        Map<String, Object> data = new HashMap<>();
        data.put("total", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope));
        data.put("collecting", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope + " and current_progress in ('需求确认','资料收集','材料准备')"));
        data.put("submitted", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope + " and current_progress in ('提交申请','已提交')"));
        data.put("accepted", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope + " and current_progress in ('受理通知','受理中')"));
        data.put("finished", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope + " and current_progress in ('注册证下发','已完成','已归档')"));
        data.put("archivePending", count("select count(*) from biz_trademark_tracking where deleted=0 and " + scope + " and ifnull(archive_status,'') not in ('已归档','已上传')"));
        data.put("orderTotal", jdbcTemplate.queryForObject("select ifnull(sum(order_amount),0) from biz_trademark_tracking where deleted=0 and " + scope, Object.class));
        data.put("purchaseTotal", jdbcTemplate.queryForObject("select ifnull(sum(purchase_amount),0) from biz_trademark_tracking where deleted=0 and " + scope, Object.class));
        data.put("paymentTotal", jdbcTemplate.queryForObject("select ifnull(sum(payment_amount),0) from biz_trademark_tracking where deleted=0 and " + scope, Object.class));
        data.put("unpaidTotal", jdbcTemplate.queryForObject("select ifnull(sum(unpaid_amount),0) from biz_trademark_tracking where deleted=0 and " + scope, Object.class));
        return ApiResponse.ok(data);
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String no = nextTrademarkNo();
        Amounts amounts = amounts(p);
        String ownerName = String.valueOf(val(p, "ownerName", dataScopeService.currentRealName(user)));
        jdbcTemplate.update("""
                insert into biz_trademark_tracking(
                  trademark_no, customer_name, belong_company, applicant_name, trademark_name, trademark_type, trademark_class,
                  agency_name, customer_contact, customer_phone, application_no, registration_no,
                  order_amount, purchase_amount, net_sales_amount, payment_amount, unpaid_amount, payment_status,
                  current_progress, status, archive_status, submit_date, acceptance_date, finish_date, owner_name, remark,
                  created_by, created_by_name
                ) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                no, val(p, "customerName", ""), val(p, "belongCompany", ""), val(p, "applicantName", ""),
                val(p, "trademarkName", ""), val(p, "trademarkType", "文字"), val(p, "trademarkClass", ""),
                val(p, "agencyName", ""), val(p, "customerContact", ""), val(p, "customerPhone", ""),
                val(p, "applicationNo", ""), val(p, "registrationNo", ""),
                amounts.orderAmount, amounts.purchaseAmount, amounts.netSalesAmount, amounts.paymentAmount, amounts.unpaidAmount, paymentStatus(amounts.orderAmount, amounts.paymentAmount),
                val(p, "currentProgress", "资料收集"), val(p, "status", "进行中"), val(p, "archiveStatus", "未上传"),
                emptyToNull(p.get("submitDate")), emptyToNull(p.get("acceptanceDate")), emptyToNull(p.get("finishDate")),
                ownerName, val(p, "remark", ""), dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        Long id = jdbcTemplate.queryForObject("select id from biz_trademark_tracking where trademark_no=?", Long.class, no);
        Long projectId = syncProject(id, no, p, amounts, ownerName, user);
        return ApiResponse.ok(Map.of("id", id, "trademarkNo", no, "projectId", projectId == null ? "" : projectId));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> p, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String scope = dataScopeService.scopeCondition(user, "", true);
        // 读取现有记录，未传入的字段保留原值
        Map<String, Object> existing = jdbcTemplate.queryForMap(
                "select * from biz_trademark_tracking where id=? and deleted=0 and " + scope, id);
        Amounts amounts = amounts(p);
        String ownerName = String.valueOf(val(p, "ownerName", str(existing, "owner_name")));
        jdbcTemplate.update("""
                update biz_trademark_tracking set
                  customer_name=?, belong_company=?, applicant_name=?, trademark_name=?, trademark_type=?, trademark_class=?,
                  agency_name=?, customer_contact=?, customer_phone=?, application_no=?, registration_no=?,
                  order_amount=?, purchase_amount=?, net_sales_amount=?, payment_amount=?, unpaid_amount=?, payment_status=?,
                  current_progress=?, status=?, archive_status=?, submit_date=?, acceptance_date=?, finish_date=?, owner_name=?, remark=?
                where id=? and deleted=0 and %s
                """.formatted(scope),
                val(p, "customerName", str(existing, "customer_name")),
                val(p, "belongCompany", str(existing, "belong_company")),
                val(p, "applicantName", str(existing, "applicant_name")),
                val(p, "trademarkName", str(existing, "trademark_name")),
                val(p, "trademarkType", str(existing, "trademark_type")),
                val(p, "trademarkClass", str(existing, "trademark_class")),
                val(p, "agencyName", str(existing, "agency_name")),
                val(p, "customerContact", str(existing, "customer_contact")),
                val(p, "customerPhone", str(existing, "customer_phone")),
                val(p, "applicationNo", str(existing, "application_no")),
                val(p, "registrationNo", str(existing, "registration_no")),
                amounts.orderAmount, amounts.purchaseAmount, amounts.netSalesAmount, amounts.paymentAmount, amounts.unpaidAmount,
                paymentStatus(amounts.orderAmount, amounts.paymentAmount),
                val(p, "currentProgress", str(existing, "current_progress")),
                val(p, "status", str(existing, "status")),
                val(p, "archiveStatus", str(existing, "archive_status")),
                p.containsKey("submitDate") ? emptyToNull(p.get("submitDate")) : existing.get("submit_date"),
                p.containsKey("acceptanceDate") ? emptyToNull(p.get("acceptanceDate")) : existing.get("acceptance_date"),
                p.containsKey("finishDate") ? emptyToNull(p.get("finishDate")) : existing.get("finish_date"),
                ownerName, val(p, "remark", str(existing, "remark")), id);
        String no = jdbcTemplate.queryForObject("select trademark_no from biz_trademark_tracking where id=?", String.class, id);
        syncProject(id, no, p, amounts, ownerName, user);
        return ApiResponse.ok(null);
    }

    private String str(Map<String, Object> map, String key) {
        Object v = map == null ? null : map.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        String scope = dataScopeService.scopeCondition(dataScopeService.currentUser(request), "", true);
        jdbcTemplate.update("update biz_trademark_tracking set deleted=1 where id=? and deleted=0 and " + scope, id);
        return ApiResponse.ok(null);
    }

    private Long syncProject(Long trademarkId, String trademarkNo, Map<String, Object> p, Amounts amounts, String ownerName, Map<String, Object> user) {
        Long projectId = nullableLong(p.get("projectId"));
        if (projectId == null && trademarkId != null) {
            projectId = jdbcTemplate.queryForObject("select project_id from biz_trademark_tracking where id=?", Long.class, trademarkId);
        }
        String projectName = String.valueOf(val(p, "trademarkName", "未命名商标"));
        String className = String.valueOf(val(p, "trademarkClass", ""));
        if (!className.isBlank()) projectName = projectName + " " + className;
        if (projectId == null || projectId <= 0) {
            String projectNo = nextProjectNo();
            jdbcTemplate.update("""
                    insert into biz_project(project_no, project_name, project_type, customer_name, project_amount, purchase_unit,
                      purchase_amount, net_sales_amount, payment_amount, unpaid_amount, company_name, owner_name,
                      status, current_stage, priority, start_date, actual_finish_date, latest_progress, remark, source_sheet,
                      external_status, created_by, created_by_name)
                    values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,
                    projectNo, projectName, "商标", val(p, "customerName", ""), amounts.orderAmount, val(p, "agencyName", ""),
                    amounts.purchaseAmount, amounts.netSalesAmount, amounts.paymentAmount, amounts.unpaidAmount, val(p, "belongCompany", ""),
                    ownerName, val(p, "status", "进行中"), val(p, "currentProgress", "资料收集"), "中", emptyToNull(p.get("submitDate")),
                    emptyToNull(p.get("finishDate")), val(p, "remark", ""), val(p, "remark", ""), "商标跟踪",
                    trademarkNo, dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
            projectId = jdbcTemplate.queryForObject("select id from biz_project where project_no=?", Long.class, projectNo);
            jdbcTemplate.update("update biz_trademark_tracking set project_id=? where id=?", projectId, trademarkId);
        } else {
            jdbcTemplate.update("""
                    update biz_project set project_name=?, project_type='商标', customer_name=?, project_amount=?, purchase_unit=?,
                      purchase_amount=?, net_sales_amount=?, payment_amount=?, unpaid_amount=?, company_name=?, owner_name=?,
                      status=?, current_stage=?, actual_finish_date=?, latest_progress=?, remark=?, external_status=?
                    where id=? and deleted=0
                    """,
                    projectName, val(p, "customerName", ""), amounts.orderAmount, val(p, "agencyName", ""),
                    amounts.purchaseAmount, amounts.netSalesAmount, amounts.paymentAmount, amounts.unpaidAmount,
                    val(p, "belongCompany", ""), ownerName, val(p, "status", "进行中"), val(p, "currentProgress", "资料收集"),
                    emptyToNull(p.get("finishDate")), val(p, "remark", ""), val(p, "remark", ""), trademarkNo, projectId);
        }
        return projectId;
    }

    private String nextTrademarkNo() {
        String maxNo = jdbcTemplate.queryForObject("select max(trademark_no) from biz_trademark_tracking where trademark_no regexp '^TM-[0-9]+$'", String.class);
        int next = 1;
        if (maxNo != null && maxNo.startsWith("TM-")) {
            try {
                next = Integer.parseInt(maxNo.substring(3)) + 1;
            } catch (Exception ignored) {
                next = 1;
            }
        }
        return "TM-" + String.format("%04d", next);
    }

    private String nextProjectNo() {
        return "P" + System.currentTimeMillis();
    }

    private Amounts amounts(Map<String, Object> p) {
        double order = doubleValue(p.get("orderAmount"));
        double purchase = doubleValue(p.get("purchaseAmount"));
        double payment = doubleValue(p.get("paymentAmount"));
        return new Amounts(order, purchase, Math.max(order - purchase, 0), payment, Math.max(order - payment, 0));
    }

    private String paymentStatus(double orderAmount, double paymentAmount) {
        if (paymentAmount <= 0) return "未回款";
        if (orderAmount > 0 && paymentAmount >= orderAmount) return "已回款";
        return "部分回款";
    }

    private Object val(Map<String, Object> p, String key, Object def) {
        Object v = p.get(key);
        return v == null || String.valueOf(v).isBlank() ? def : v;
    }

    private Object emptyToNull(Object v) {
        return v == null || String.valueOf(v).isBlank() ? null : v;
    }

    private Long nullableLong(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        if (value instanceof Number number) return number.longValue();
        try {
            return Long.parseLong(String.valueOf(value));
        } catch (Exception ignored) {
            return null;
        }
    }

    private double doubleValue(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return 0;
        try {
            return Double.parseDouble(String.valueOf(value).replace(",", "").trim());
        } catch (Exception ignored) {
            return 0;
        }
    }

    private Long count(String sql) {
        Long value = jdbcTemplate.queryForObject(sql, Long.class);
        return value == null ? 0L : value;
    }

    private record Amounts(double orderAmount, double purchaseAmount, double netSalesAmount, double paymentAmount, double unpaidAmount) {
    }
}
