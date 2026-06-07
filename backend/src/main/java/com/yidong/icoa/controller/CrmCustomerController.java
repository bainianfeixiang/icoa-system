package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.jdbc.core.JdbcTemplate;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/crm/customers")
public class CrmCustomerController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    public CrmCustomerController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists crm_customer (
                  id bigint primary key auto_increment,
                  customer_name varchar(200) not null,
                  credit_code varchar(64) default null,
                  contact_name varchar(100) default null,
                  contact_phone varchar(100) default null,
                  wechat varchar(100) default null,
                  region varchar(100) default null,
                  industry varchar(100) default null,
                  source varchar(100) default null,
                  service_interest varchar(255) default null,
                  tags varchar(500) default null,
                  customer_level varchar(32) default null,
                  status varchar(64) default null,
                  deal_status varchar(32) default '未成交',
                  pool_type varchar(32) not null default 'public',
                  owner_id bigint default null,
                  owner_name varchar(100) default null,
                  private_started_at datetime default null,
                  last_private_owner_id bigint default null,
                  last_private_owner_name varchar(100) default null,
                  public_source_owner_id bigint default null,
                  public_source_owner_name varchar(100) default null,
                  public_source_at datetime default null,
                  release_reason varchar(500) default null,
                  protected_until date default null,
                  protected_reason varchar(500) default null,
                  next_follow_date date default null,
                  last_follow_at datetime default null,
                  remark text default null,
                  created_by bigint default null,
                  created_by_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_crm_customer_pool (pool_type),
                  index idx_crm_customer_owner (owner_id),
                  index idx_crm_customer_name (customer_name),
                  index idx_crm_customer_phone (contact_phone),
                  index idx_crm_customer_next_follow (next_follow_date),
                  index idx_crm_customer_private_started (private_started_at),
                  index idx_crm_customer_public_source (public_source_owner_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_customer_pool_log (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  action varchar(64) not null,
                  from_pool varchar(32) default null,
                  to_pool varchar(32) default null,
                  from_owner_name varchar(100) default null,
                  to_owner_name varchar(100) default null,
                  remark varchar(500) default null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  index idx_crm_pool_log_customer (customer_id),
                  index idx_crm_pool_log_time (created_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("crm_customer", "deal_status", "varchar(32) default '未成交'");
        addColumn("crm_customer", "private_started_at", "datetime default null");
        addColumn("crm_customer", "last_private_owner_id", "bigint default null");
        addColumn("crm_customer", "last_private_owner_name", "varchar(100) default null");
        addColumn("crm_customer", "public_source_owner_id", "bigint default null");
        addColumn("crm_customer", "public_source_owner_name", "varchar(100) default null");
        addColumn("crm_customer", "public_source_at", "datetime default null");
        addColumn("crm_customer", "release_reason", "varchar(500) default null");
        addColumn("crm_customer", "protected_until", "date default null");
        addColumn("crm_customer", "protected_reason", "varchar(500) default null");
        jdbcTemplate.update("""
                update crm_customer
                set private_started_at=ifnull(private_started_at, created_at),
                    last_private_owner_id=ifnull(last_private_owner_id, owner_id),
                    last_private_owner_name=ifnull(last_private_owner_name, owner_name)
                where deleted=0 and pool_type='private'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('crm:view','商机客户管理','menu',null,'GET:/api/crm/**',63,'enabled'),
                ('crm:write','商机客户维护','button','crm:view','POST:/api/crm/**;PUT:/api/crm/**',64,'enabled')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'admin', perm_code from sys_permission where perm_code in ('crm:view','crm:write')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('operator','crm:view'),('operator','crm:write'),
                ('ops_manager','crm:view'),('ops_manager','crm:write'),
                ('ops_staff','crm:view'),('ops_staff','crm:write'),
                ('viewer','crm:view')
                """);
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(defaultValue = "private") String pool,
                                                       @RequestParam(defaultValue = "") String keyword,
                                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String like = "%" + keyword + "%";
        boolean publicPool = "public".equals(pool);
        String ownerFilter = publicPool ? "" : " and (owner_id=? or ?)";
        Object[] args = publicPool
                ? new Object[]{pool, like, like, like, like, like, like, like}
                : new Object[]{pool, like, like, like, like, like, like, like, dataScopeService.currentUserId(user), isManager(user)};
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, customer_name customerName, credit_code creditCode, contact_name contactName,
                       contact_phone contactPhone, wechat, region, industry, source, service_interest serviceInterest,
                       tags, customer_level customerLevel, status, deal_status dealStatus, pool_type poolType,
                       owner_id ownerId, owner_name ownerName,
                       date_format(private_started_at, '%Y-%m-%d %H:%i') privateStartedAt,
                       timestampdiff(day, private_started_at, now()) privateHeldDays,
                       last_private_owner_id lastPrivateOwnerId, last_private_owner_name lastPrivateOwnerName,
                       public_source_owner_id publicSourceOwnerId, public_source_owner_name publicSourceOwnerName,
                       date_format(public_source_at, '%Y-%m-%d %H:%i') publicSourceAt,
                       release_reason releaseReason,
                       date_format(protected_until, '%Y-%m-%d') protectedUntil, protected_reason protectedReason,
                       date_format(next_follow_date, '%Y-%m-%d') nextFollowDate,
                       date_format(last_follow_at, '%Y-%m-%d %H:%i') lastFollowAt, remark,
                       date_format(updated_at, '%Y-%m-%d %H:%i') updatedAt
                from crm_customer
                where deleted=0 and pool_type=?
                  and (ifnull(customer_name,'') like ? or ifnull(contact_name,'') like ?
                    or ifnull(contact_phone,'') like ? or ifnull(service_interest,'') like ?
                    or ifnull(tags,'') like ? or ifnull(owner_name,'') like ?
                    or ifnull(public_source_owner_name,'') like ?)
                """ + ownerFilter + """
                order by ifnull(next_follow_date, '2999-12-31') asc, updated_at desc
                limit 500
                """, args));
    }

    @GetMapping("/{id}/pool-logs")
    public ApiResponse<List<Map<String, Object>>> poolLogs(@PathVariable Long id, HttpServletRequest request) {
        requireVisible(id, request);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, customer_id customerId, action, from_pool fromPool, to_pool toPool,
                       from_owner_name fromOwnerName, to_owner_name toOwnerName, remark,
                       operator_id operatorId, operator_name operatorName,
                       date_format(created_at, '%Y-%m-%d %H:%i') createdAt
                from crm_customer_pool_log
                where customer_id=?
                order by created_at desc
                """, id));
    }

    @PostMapping
    public ApiResponse<Object> create(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String pool = val(body, "poolType", "public");
        boolean privatePool = "private".equals(pool);
        Long userId = dataScopeService.currentUserId(user);
        String realName = dataScopeService.currentRealName(user);
        Long ownerId = privatePool ? userId : null;
        String ownerName = privatePool ? realName : "";
        jdbcTemplate.update("""
                insert into crm_customer(customer_name, credit_code, contact_name, contact_phone, wechat, region,
                  industry, source, service_interest, tags, customer_level, status, deal_status, pool_type,
                  owner_id, owner_name, private_started_at, last_private_owner_id, last_private_owner_name,
                  public_source_owner_id, public_source_owner_name, public_source_at, release_reason,
                  protected_until, protected_reason, next_follow_date, remark, created_by, created_by_name)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, required(body, "customerName"), val(body, "creditCode", ""), val(body, "contactName", ""),
                val(body, "contactPhone", ""), val(body, "wechat", ""), val(body, "region", ""),
                val(body, "industry", ""), val(body, "source", ""), val(body, "serviceInterest", ""),
                val(body, "tags", ""), val(body, "customerLevel", "B"), val(body, "status", "新客户"),
                val(body, "dealStatus", "未成交"), pool, ownerId, ownerName,
                privatePool ? now() : null, privatePool ? ownerId : null, privatePool ? ownerName : "",
                longOrNull(body.get("publicSourceOwnerId")), val(body, "publicSourceOwnerName", ""),
                dateTime(body.get("publicSourceAt")), val(body, "releaseReason", ""),
                date(body.get("protectedUntil")), val(body, "protectedReason", ""),
                date(body.get("nextFollowDate")), val(body, "remark", ""), userId, realName);
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        log(id, "create", "", pool, "", ownerName, "新建客户", user);
        return ApiResponse.ok(Map.of("id", id));
    }

    @PutMapping("/{id}")
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        int updated = jdbcTemplate.update("""
                update crm_customer set customer_name=?, credit_code=?, contact_name=?, contact_phone=?, wechat=?,
                  region=?, industry=?, source=?, service_interest=?, tags=?, customer_level=?, status=?,
                  deal_status=?, protected_until=?, protected_reason=?, next_follow_date=?, remark=?
                where id=? and deleted=0 and (pool_type='public' or owner_id=? or ?)
                """, required(body, "customerName"), val(body, "creditCode", ""), val(body, "contactName", ""),
                val(body, "contactPhone", ""), val(body, "wechat", ""), val(body, "region", ""),
                val(body, "industry", ""), val(body, "source", ""), val(body, "serviceInterest", ""),
                val(body, "tags", ""), val(body, "customerLevel", "B"), val(body, "status", "新客户"),
                val(body, "dealStatus", "未成交"), date(body.get("protectedUntil")), val(body, "protectedReason", ""),
                date(body.get("nextFollowDate")), val(body, "remark", ""), id,
                dataScopeService.currentUserId(user), isManager(user));
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(Map.of("id", id));
    }

    @PostMapping("/{id}/claim")
    public ApiResponse<Object> claim(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);
        String realName = dataScopeService.currentRealName(user);
        int updated = jdbcTemplate.update("""
                update crm_customer
                set pool_type='private', owner_id=?, owner_name=?, status='已领取',
                    private_started_at=now(), last_private_owner_id=?, last_private_owner_name=?
                where id=? and deleted=0 and pool_type='public'
                """, userId, realName, userId, realName, id);
        if (updated == 0) return ApiResponse.badRequest("客户不存在或已被领取");
        log(id, "claim", "public", "private", "", realName, "领取到私域", user);
        return ApiResponse.ok(Map.of("id", id));
    }

    @PostMapping("/{id}/release")
    public ApiResponse<Object> release(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> body,
                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String reason = releaseText(body, "主动释放到公海");
        Map<String, Object> old = jdbcTemplate.queryForMap("""
                select pool_type, owner_id, owner_name
                from crm_customer where id=? and deleted=0
                """, id);
        int updated = releaseCustomer(id, reason, user, false);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        log(id, "release", String.valueOf(old.get("pool_type")), "public", String.valueOf(old.get("owner_name")), "",
                reason, user);
        return ApiResponse.ok(Map.of("id", id));
    }

    @PostMapping("/auto-release-overdue")
    public ApiResponse<Object> autoReleaseOverdue(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!isManager(user)) return ApiResponse.forbidden("forbidden");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select c.id, c.pool_type, c.owner_name
                from crm_customer c
                where c.deleted=0 and c.pool_type='private'
                  and ifnull(c.deal_status,'未成交') <> '已成交'
                  and ifnull(c.status,'') <> '已成交'
                  and ifnull(c.protected_until, '1900-01-01') < curdate()
                  and ifnull(c.private_started_at, c.created_at) < date_sub(now(), interval 30 day)
                  and not exists (
                    select 1 from biz_opportunity o
                    where o.deleted=0 and o.crm_customer_id=c.id
                      and (o.stage='已赢单' or o.converted_project_id is not null or o.converted_contract_id is not null)
                  )
                limit 500
                """);
        int count = 0;
        for (Map<String, Object> row : rows) {
            Long id = ((Number) row.get("id")).longValue();
            String reason = "私域超过30天未成交自动转公海";
            int updated = releaseCustomer(id, reason, user, true);
            if (updated > 0) {
                count += 1;
                log(id, "auto_release", String.valueOf(row.get("pool_type")), "public", String.valueOf(row.get("owner_name")), "",
                        reason, user);
            }
        }
        return ApiResponse.ok(Map.of("released", count));
    }

    private int releaseCustomer(Long id, String reason, Map<String, Object> user, boolean autoRelease) {
        String status = autoRelease ? "超期释放" : "公海待开发";
        return jdbcTemplate.update("""
                update crm_customer
                set pool_type='public', owner_id=null, owner_name='', status=?,
                    public_source_owner_id=last_private_owner_id,
                    public_source_owner_name=last_private_owner_name,
                    public_source_at=now(),
                    release_reason=?
                where id=? and deleted=0 and pool_type='private' and (owner_id=? or ?)
                """, status, reason, id, dataScopeService.currentUserId(user), isManager(user));
    }

    private void requireVisible(Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long count = jdbcTemplate.queryForObject("""
                select count(*)
                from crm_customer
                where id=? and deleted=0 and (pool_type='public' or owner_id=? or ?)
                """, Long.class, id, dataScopeService.currentUserId(user), isManager(user));
        if (count == null || count == 0) {
            throw new IllegalArgumentException("record not found or forbidden");
        }
    }

    private void log(Long customerId, String action, String fromPool, String toPool, String fromOwner,
                     String toOwner, String remark, Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into crm_customer_pool_log(customer_id, action, from_pool, to_pool, from_owner_name,
                  to_owner_name, remark, operator_id, operator_name)
                values(?,?,?,?,?,?,?,?,?)
                """, customerId, action, fromPool, toPool, fromOwner, toOwner, remark,
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
    }

    private boolean isManager(Map<String, Object> user) {
        String role = String.valueOf(user == null ? "" : user.getOrDefault("role_code", ""));
        return "admin".equals(role) || "operator".equals(role) || "ops_manager".equals(role);
    }

    private String required(Map<String, Object> p, String key) {
        String value = val(p, key, "");
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private String val(Map<String, Object> p, String key, Object def) {
        if (p == null) return String.valueOf(def == null ? "" : def);
        Object value = p.get(key);
        return value == null || String.valueOf(value).isBlank() ? String.valueOf(def == null ? "" : def) : String.valueOf(value);
    }

    private String releaseText(Map<String, Object> body, String fallback) {
        String reason = val(body, "reason", "");
        String remark = val(body, "remark", "");
        if (reason.isBlank()) reason = fallback;
        return remark.isBlank() ? reason : reason + "：" + remark;
    }

    private Object date(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object dateTime(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private String now() {
        return java.time.LocalDateTime.now().toString().replace('T', ' ');
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private void addColumn(String table, String column, String definition) {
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
