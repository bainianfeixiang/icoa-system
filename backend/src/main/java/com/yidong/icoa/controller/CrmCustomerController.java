package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.EnterpriseNameUniquenessService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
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
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/crm/customers")
public class CrmCustomerController {
    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;
    private final AuthService authService;
    private final EnterpriseNameUniquenessService enterpriseNameUniquenessService;
    private final ObjectMapper objectMapper;

    public CrmCustomerController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService, AuthService authService,
                                 EnterpriseNameUniquenessService enterpriseNameUniquenessService, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
        this.authService = authService;
        this.enterpriseNameUniquenessService = enterpriseNameUniquenessService;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists crm_customer (
                  id bigint primary key auto_increment,
                  customer_code varchar(64) default null,
                  customer_name varchar(200) not null,
                  credit_code varchar(64) default null,
                  contact_name varchar(100) default null,
                  contact_phone varchar(100) default null,
                  wechat varchar(100) default null,
                  address varchar(500) default null,
                  region varchar(100) default null,
                  industry varchar(100) default null,
                  source varchar(100) default null,
                  service_interest varchar(255) default null,
                  customer_motive varchar(64) default null,
                  price_sensitivity varchar(32) default null,
                  need_clarity varchar(32) default null,
                  time_urgency varchar(32) default null,
                  decision_roles varchar(255) default null,
                  demand_score int default 0,
                  demand_level varchar(32) default null,
                  tags varchar(500) default null,
                  customer_level varchar(32) default null,
                  communication_status varchar(32) default '第一次沟通',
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
                  claim_reason varchar(32) default null,
                  protected_until date default null,
                  protected_reason varchar(500) default null,
                  next_follow_date date default null,
                  release_at date default null,
                  last_follow_at datetime default null,
                  pinned tinyint not null default 0,
                  marker_color varchar(32) default null,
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
                create table if not exists crm_customer_communication_record (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  communication_no int not null,
                  communication_time datetime not null,
                  communication_method varchar(32) not null,
                  content text not null,
                  operator_id bigint default null,
                  operator_name varchar(100) default null,
                  created_at datetime not null default current_timestamp,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_crm_comm_customer (customer_id),
                  index idx_crm_comm_time (communication_time)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_customer_communication_supplement (
                  id bigint primary key auto_increment,
                  communication_record_id bigint not null,
                  content text not null,
                  created_by bigint not null,
                  created_by_name varchar(100) not null,
                  created_at datetime not null default current_timestamp,
                  index idx_crm_supplement_record (communication_record_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_customer_communication_audit (
                  id bigint primary key auto_increment,
                  communication_record_id bigint not null,
                  customer_id bigint not null,
                  before_time datetime default null,
                  before_method varchar(32) default null,
                  before_content text,
                  after_time datetime default null,
                  after_method varchar(32) default null,
                  after_content text,
                  modify_reason varchar(500) not null,
                  operator_id bigint not null,
                  operator_name varchar(100) not null,
                  created_at datetime not null default current_timestamp,
                  index idx_crm_comm_audit_record (communication_record_id),
                  index idx_crm_comm_audit_customer (customer_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_customer_number_sequence (
                  initials varchar(16) not null,
                  seq_year int not null,
                  current_value int not null default 0,
                  updated_at datetime not null default current_timestamp on update current_timestamp,
                  primary key (initials, seq_year)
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
        jdbcTemplate.execute("""
                create table if not exists crm_daily_claim_counter (
                  id bigint primary key auto_increment,
                  user_id bigint not null,
                  claim_date date not null,
                  claim_count int not null default 0,
                  unique key uk_user_claim_date (user_id, claim_date)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.execute("""
                create table if not exists crm_follow_timeout_notify (
                  id bigint primary key auto_increment,
                  customer_id bigint not null,
                  owner_id bigint not null,
                  notify_type varchar(32) not null default 'TIMEOUT_WARN',
                  warned_at datetime not null,
                  acknowledged tinyint not null default 0,
                  index idx_timeout_owner (owner_id, acknowledged),
                  index idx_timeout_customer (customer_id)
                ) engine=InnoDB default charset=utf8mb4
                """);
        addColumn("crm_customer", "deal_status", "varchar(32) default '未成交'");
        addColumn("crm_customer", "communication_status", "varchar(32) default '第一次沟通'");
        addColumn("crm_customer", "private_started_at", "datetime default null");
        addColumn("crm_customer", "last_private_owner_id", "bigint default null");
        addColumn("crm_customer", "last_private_owner_name", "varchar(100) default null");
        addColumn("crm_customer", "public_source_owner_id", "bigint default null");
        addColumn("crm_customer", "public_source_owner_name", "varchar(100) default null");
        addColumn("crm_customer", "public_source_at", "datetime default null");
        addColumn("crm_customer", "release_reason", "varchar(500) default null");
        addColumn("crm_customer", "claim_reason", "varchar(32) default null");
        addColumn("crm_customer", "protected_until", "date default null");
        addColumn("crm_customer", "protected_reason", "varchar(500) default null");
        addColumn("crm_customer", "customer_code", "varchar(64) default null");
        addColumn("crm_customer", "address", "varchar(500) default null");
        addColumn("crm_customer", "release_at", "date default null");
        addColumn("crm_customer", "pinned", "tinyint not null default 0");
        addColumn("crm_customer", "marker_color", "varchar(32) default null");
        addColumn("crm_customer", "created_by", "bigint default null");
        addColumn("crm_customer", "created_by_name", "varchar(100) default null");
        addColumn("crm_customer", "opportunity_stage", "varchar(32) default null");
        addColumn("crm_customer", "estimated_amount", "decimal(15,2) default null");
        addColumn("crm_customer", "expected_close_date", "date default null");
        addColumn("crm_customer", "loss_reason", "varchar(500) default null");
        addColumn("crm_customer", "business_line", "varchar(32) default 'sales'");
        addColumn("crm_customer", "customer_motive", "varchar(64) default null");
        addColumn("crm_customer", "price_sensitivity", "varchar(32) default null");
        addColumn("crm_customer", "need_clarity", "varchar(32) default null");
        addColumn("crm_customer", "time_urgency", "varchar(32) default null");
        addColumn("crm_customer", "decision_roles", "varchar(255) default null");
        addColumn("crm_customer", "demand_score", "int default 0");
        addColumn("crm_customer", "demand_level", "varchar(32) default null");
        addColumn("crm_customer_communication_record", "communication_no", "int default null");
        addColumn("sys_user", "name_initials", "varchar(16) default null");
        addUniqueIndex("crm_customer", "uk_crm_customer_code", "customer_code");
        seedNameInitials();
        jdbcTemplate.update("""
                update crm_customer
                set private_started_at=ifnull(private_started_at, created_at),
                    last_private_owner_id=ifnull(last_private_owner_id, owner_id),
                    last_private_owner_name=ifnull(last_private_owner_name, owner_name),
                    release_at=date_add(date(ifnull(private_started_at, created_at)), interval 2 month)
                where deleted=0 and pool_type='private'
                """);
        jdbcTemplate.update("""
                update crm_customer c
                left join sys_user u on u.id=c.created_by
                set c.created_by=ifnull(c.created_by, c.owner_id),
                    c.created_by_name=coalesce(nullif(c.created_by_name,''), nullif(u.real_name,''), nullif(c.owner_name,''))
                where c.deleted=0 and (c.created_by is null or ifnull(c.created_by_name,'')='')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no, status)
                values
                ('crm:view','商机客户管理','menu',null,'GET:/api/crm/**',63,'enabled'),
                ('crm:write','商机客户维护','button','crm:view','POST:/api/crm/**;PUT:/api/crm/**',64,'enabled')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                select 'system_admin', perm_code from sys_permission where perm_code in ('crm:view','crm:write')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code, perm_code)
                values
                ('super_admin','crm:view'),('super_admin','crm:write'),
                ('operation_manager','crm:view'),('operation_manager','crm:write'),
                ('investment_manager','crm:view'),('investment_manager','crm:write'),
                ('sales_consultant','crm:view'),('sales_consultant','crm:write'),
                ('investment_consultant','crm:view'),('investment_consultant','crm:write')
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code,perm_name,perm_type,parent_code,path_pattern,sort_no,status)
                values('crm:supplement','沟通补充记录','button','crm:view',
                  'POST:/api/crm/customers/communication-records/**',105,'enabled')
                """);
        jdbcTemplate.update("""
                update sys_permission set path_pattern='POST:/api/crm/customers/communication-records/**'
                where perm_code='crm:supplement'
                """);
        jdbcTemplate.update("""
                insert ignore into sys_role_permission(role_code,perm_code)
                values('sales_consultant','crm:supplement'),('investment_consultant','crm:supplement')
                """);
    }

    @GetMapping
    public ApiResponse<?> list(@RequestParam(defaultValue = "private") String pool,
                                                       @RequestParam(defaultValue = "") String keyword,
                                                       @RequestParam(defaultValue = "") String serviceInterest,
                                                       @RequestParam(defaultValue = "") String customerLevel,
                                                       @RequestParam(defaultValue = "") String publicDaysMin,
                                                       @RequestParam(defaultValue = "") String publicDaysMax,
                                                       @RequestParam(defaultValue = "") String prevOwner,
                                                       @RequestParam(defaultValue = "") String opportunityStage,
                                                       @RequestParam(defaultValue = "") String businessLine,
                                                       @RequestParam(defaultValue = "") String publicSourceStart,
                                                       @RequestParam(defaultValue = "") String publicSourceEnd,
                                                       @RequestParam(defaultValue = "") String createdStart,
                                                       @RequestParam(defaultValue = "") String createdEnd,
                                                       @RequestParam(defaultValue = "") String markerColor,
                                                       @RequestParam(defaultValue = "") String communicationStatus,
                                                       @RequestParam(defaultValue = "") String releaseStart,
                                                       @RequestParam(defaultValue = "") String releaseEnd,
                                                       @RequestParam(defaultValue = "") String releaseDue,
                                                       @RequestParam(defaultValue = "") String phoneState,
                                                       @RequestParam(defaultValue = "") String sourceFilter,
                                                       @RequestParam(defaultValue = "updatedAt") String sortBy,
                                                       @RequestParam(defaultValue = "1") Integer page,
                                                       @RequestParam(defaultValue = "0") Integer pageSize,
                                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String like = "%" + keyword + "%";
        boolean publicPool = "public".equals(pool);
        Long userId = dataScopeService.currentUserId(user);
        boolean manager = isManager(user);

        // 业务线隔离：优先使用请求参数，未指定则根据角色自动判断
        String bl = businessLine.isBlank() ? getBusinessLine(user) : businessLine;

        StringBuilder sql = new StringBuilder("""
                select id, customer_code customerCode, customer_name customerName, credit_code creditCode,
                       contact_name contactName, contact_phone contactPhone, wechat, address, region, industry, source,
                       service_interest serviceInterest, customer_motive customerMotive,
                       price_sensitivity priceSensitivity, need_clarity needClarity, time_urgency timeUrgency,
                       decision_roles decisionRoles, demand_score demandScore, demand_level demandLevel,
                       customer_level customerLevel,
                       communication_status communicationStatus, status,
                       deal_status dealStatus, pool_type poolType, owner_id ownerId, owner_name ownerName,
                       created_by createdBy, created_by_name createdByName,
                       date_format(private_started_at, '%Y-%m-%d %H:%i') privateStartedAt,
                       timestampdiff(day, private_started_at, now()) privateHeldDays,
                       last_private_owner_id lastPrivateOwnerId, last_private_owner_name lastPrivateOwnerName,
                       public_source_owner_id publicSourceOwnerId, public_source_owner_name publicSourceOwnerName,
                       date_format(public_source_at, '%Y-%m-%d %H:%i') publicSourceAt,
                       timestampdiff(day, public_source_at, now()) publicSeaDays,
                       release_reason releaseReason,
                       date_format(protected_until, '%Y-%m-%d') protectedUntil, protected_reason protectedReason,
                       date_format(next_follow_date, '%Y-%m-%d') nextFollowDate,
                       date_format(release_at, '%Y-%m-%d') releaseAt,
                       pinned, marker_color markerColor, business_line businessLine,
                       opportunity_stage opportunityStage, estimated_amount estimatedAmount,
                       date_format(expected_close_date, '%Y-%m-%d') expectedCloseDate,
                       loss_reason lossReason,
                       date_format(last_follow_at, '%Y-%m-%d %H:%i') lastFollowAt,
                       remark, date_format(created_at, '%Y-%m-%d %H:%i') createdAt,
                       (select date_format(r.communication_time, '%Y-%m-%d %H:%i')
                        from crm_customer_communication_record r
                        where r.deleted=0 and r.customer_id=crm_customer.id
                        order by r.communication_time desc, r.id desc limit 1) latestCommunicationTime,
                       (select r.communication_method
                        from crm_customer_communication_record r
                        where r.deleted=0 and r.customer_id=crm_customer.id
                        order by r.communication_time desc, r.id desc limit 1) latestCommunicationMethod,
                       (select r.content
                        from crm_customer_communication_record r
                        where r.deleted=0 and r.customer_id=crm_customer.id
                        order by r.communication_time desc, r.id desc limit 1) latestCommunicationContent,
                       date_format(updated_at, '%Y-%m-%d %H:%i') updatedAt
                from crm_customer
                where deleted=0 and pool_type=?
                  and (ifnull(customer_code,'') like ?
                    or ifnull(customer_name,'') like ? or ifnull(contact_name,'') like ?
                    or ifnull(contact_phone,'') like ? or ifnull(address,'') like ? or ifnull(service_interest,'') like ?
                    or ifnull(customer_motive,'') like ? or ifnull(decision_roles,'') like ?
                    or ifnull(owner_name,'') like ?
                    or ifnull(public_source_owner_name,'') like ?
                    or ifnull(created_by_name,'') like ?)
                """);

        List<Object> argList = new ArrayList<>();
        argList.add(pool);
        argList.add(like); argList.add(like); argList.add(like); argList.add(like);
        argList.add(like); argList.add(like); argList.add(like); argList.add(like); argList.add(like); argList.add(like); argList.add(like);

        // 公海池额外过滤
        if (publicPool) {
            // 公海按业务线隔离，天衣云公海仅在独立入口展示。
            sql.append(" and ifnull(business_line,'sales')=?");
            argList.add(bl);

            // 保护期过滤：保护期内仅原销售可见
            sql.append(" and (ifnull(protected_until,'1900-01-01')<curdate() or last_private_owner_id=?)");
            argList.add(userId);

            // 认证项目筛选
            if (!serviceInterest.isBlank()) {
                sql.append(" and ifnull(service_interest,'') like ?");
                argList.add("%" + serviceInterest + "%");
            }
            // 重要程度筛选
            if (!customerLevel.isBlank()) {
                if ("无等级".equals(customerLevel)) {
                    sql.append(" and ifnull(customer_level,'') in ('','无等级')");
                } else {
                    sql.append(" and ifnull(customer_level,'')=?");
                    argList.add(customerLevel);
                }
            }
            if (!publicSourceStart.isBlank()) {
                sql.append(" and date(public_source_at) >= ?");
                argList.add(publicSourceStart);
            }
            if (!publicSourceEnd.isBlank()) {
                sql.append(" and date(public_source_at) <= ?");
                argList.add(publicSourceEnd);
            }
            if (!createdStart.isBlank()) {
                sql.append(" and date(created_at) >= ?");
                argList.add(createdStart);
            }
            if (!createdEnd.isBlank()) {
                sql.append(" and date(created_at) <= ?");
                argList.add(createdEnd);
            }
            if ("has".equals(phoneState)) {
                sql.append(" and ifnull(contact_phone,'')<>''");
            } else if ("missing".equals(phoneState)) {
                sql.append(" and ifnull(contact_phone,'')=''");
            }
            if (!sourceFilter.isBlank()) {
                sql.append(" and ifnull(source,'') like ?");
                argList.add("%" + sourceFilter + "%");
            }
            // 公海天数范围筛选
            if (!publicDaysMin.isBlank()) {
                sql.append(" and timestampdiff(day, ifnull(public_source_at, created_at), now()) >= ?");
                argList.add(Integer.parseInt(publicDaysMin));
            }
            if (!publicDaysMax.isBlank()) {
                sql.append(" and timestampdiff(day, ifnull(public_source_at, created_at), now()) <= ?");
                argList.add(Integer.parseInt(publicDaysMax));
            }
            // 前业务员筛选
            if (!prevOwner.isBlank()) {
                sql.append(" and ifnull(public_source_owner_name,'') like ?");
                argList.add("%" + prevOwner + "%");
            }
        } else {
            // 归属人始终可见自己认领的客户；管理人员仍按业务线查看。
            sql.append(" and (owner_id=? or (? and ifnull(business_line,'sales')=?))");
            argList.add(userId);
            argList.add(manager);
            argList.add(bl);

            sql.append("""
                      and not exists (
                        select 1 from biz_opportunity o
                        where o.deleted=0 and o.crm_customer_id=crm_customer.id
                          and ifnull(o.archived,0)=0
                          and ifnull(o.result_status,'跟进中')='跟进中'
                      )
                    """);
            // 商机阶段筛选
            if (!opportunityStage.isBlank()) {
                sql.append(" and ifnull(opportunity_stage,'')=?");
                argList.add(opportunityStage);
            }
            if (!createdStart.isBlank()) {
                sql.append(" and date(created_at) >= ?");
                argList.add(createdStart);
            }
            if (!createdEnd.isBlank()) {
                sql.append(" and date(created_at) <= ?");
                argList.add(createdEnd);
            }
            if (!markerColor.isBlank()) {
                sql.append(" and ifnull(marker_color,'middle')=?");
                argList.add(markerColor);
            }
            if (!communicationStatus.isBlank()) {
                sql.append(" and ifnull(communication_status,'')=?");
                argList.add(communicationStatus);
            }
            if (!releaseStart.isBlank()) {
                sql.append(" and date(release_at) >= ?");
                argList.add(releaseStart);
            }
            if (!releaseEnd.isBlank()) {
                sql.append(" and date(release_at) <= ?");
                argList.add(releaseEnd);
            }
            if ("3days".equals(releaseDue)) {
                sql.append(" and release_at >= curdate() and release_at <= date_add(curdate(), interval 3 day)");
            } else if ("7days".equals(releaseDue)) {
                sql.append(" and release_at >= curdate() and release_at <= date_add(curdate(), interval 7 day)");
            } else if ("overdue".equals(releaseDue)) {
                sql.append(" and release_at < curdate()");
            }
        }

        String countSql = "select count(*) from (" + sql + ") t";
        Integer total = pageSize != null && pageSize > 0
                ? jdbcTemplate.queryForObject(countSql, Integer.class, argList.toArray())
                : null;

        String orderBy = switch (sortBy) {
            case "publicSourceAt" -> "public_source_at desc";
            case "createdAt" -> "created_at desc";
            case "publicDays" -> "timestampdiff(day, ifnull(public_source_at, created_at), now()) desc";
            default -> "updated_at desc";
        };
        sql.append(" order by pinned desc, ").append(orderBy);
        if (pageSize != null && pageSize > 0) {
            int safePageSize = Math.max(10, Math.min(200, pageSize));
            int safePage = Math.max(1, page == null ? 1 : page);
            sql.append(" limit ? offset ?");
            argList.add(safePageSize);
            argList.add((safePage - 1) * safePageSize);
            Map<String, Object> result = new java.util.LinkedHashMap<>();
            result.put("records", jdbcTemplate.queryForList(sql.toString(), argList.toArray()));
            result.put("total", total == null ? 0 : total);
            result.put("page", safePage);
            result.put("pageSize", safePageSize);
            return ApiResponse.ok(result);
        }
        sql.append(" limit 500");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), argList.toArray()));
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

    @GetMapping("/{id}")
    public ApiResponse<Map<String, Object>> detail(@PathVariable Long id, HttpServletRequest request) {
        requireVisible(id, request);
        return ApiResponse.ok(jdbcTemplate.queryForMap("""
                select id,customer_code customerCode,customer_name customerName,credit_code creditCode,
                       contact_name contactName,contact_phone contactPhone,wechat,address,region,industry,source,
                       service_interest serviceInterest,customer_motive customerMotive,
                       price_sensitivity priceSensitivity,need_clarity needClarity,time_urgency timeUrgency,
                       decision_roles decisionRoles,demand_score demandScore,demand_level demandLevel,
                       customer_level customerLevel,
                       communication_status communicationStatus,status,deal_status dealStatus,pool_type poolType,
                       owner_id ownerId,owner_name ownerName,created_by createdBy,created_by_name createdByName,
                       date_format(private_started_at,'%Y-%m-%d %H:%i') privateStartedAt,
                       date_format(next_follow_date,'%Y-%m-%d') nextFollowDate,
                       date_format(release_at,'%Y-%m-%d') releaseAt,
                       date_format(last_follow_at,'%Y-%m-%d %H:%i') lastFollowAt,
                       remark,date_format(created_at,'%Y-%m-%d %H:%i') createdAt,
                       date_format(updated_at,'%Y-%m-%d %H:%i') updatedAt
                from crm_customer where id=? and deleted=0
                """, id));
    }

    @GetMapping("/duplicate-check")
    public ApiResponse<Map<String, Object>> duplicateCheck(@RequestParam(defaultValue = "") String customerName,
                                                           @RequestParam(defaultValue = "") String contactPhone,
                                                           @RequestParam(required = false) Long excludeId) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("customerName", customerName);
        body.put("contactPhone", contactPhone);
        return ApiResponse.ok(duplicateCustomerResult(body, excludeId));
    }

    @GetMapping("/{id}/communication-records")
    public ApiResponse<List<Map<String, Object>>> communicationRecords(@PathVariable Long id, HttpServletRequest request) {
        requireVisible(id, request);
        List<Map<String, Object>> records = jdbcTemplate.queryForList("""
                select id, customer_id customerId, communication_no communicationNo,
                       date_format(communication_time, '%Y-%m-%d %H:%i') communicationTime,
                       communication_method communicationMethod, content,
                       operator_id operatorId, operator_name operatorName,
                       date_format(created_at, '%Y-%m-%d %H:%i') createdAt
                from crm_customer_communication_record
                where deleted=0 and customer_id=?
                order by communication_time desc, id desc
                """, id);
        for (Map<String, Object> record : records) {
            record.put("supplements", jdbcTemplate.queryForList("""
                    select id,content,created_by createdBy,created_by_name createdByName,
                           date_format(created_at,'%Y-%m-%d %H:%i') createdAt
                    from crm_customer_communication_supplement
                    where communication_record_id=?
                    order by id
                    """, record.get("id")));
        }
        return ApiResponse.ok(records);
    }

    @PostMapping("/{id}/communication-records")
    public ApiResponse<Object> appendCommunicationRecords(@PathVariable Long id,
                                                          @RequestBody(required = false) List<Map<String, Object>> records,
                                                          HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        requireVisible(id, request);
        List<Map<String, Object>> submitted = records == null ? List.of() : records.stream()
                .filter(record -> !val(record, "content", "").trim().isBlank())
                .toList();
        Integer existingCount = jdbcTemplate.queryForObject("""
                select count(*) from crm_customer_communication_record
                where customer_id=? and deleted=0
                """, Integer.class, id);
        int currentCount = existingCount == null ? 0 : existingCount;
        for (Map<String, Object> record : submitted) {
            int communicationNo = currentCount + 1;
            insertCommunicationRecord(id, communicationNo, record, user);
            currentCount++;
        }
        return ApiResponse.ok(Map.of("customerId", id, "count", currentCount));
    }

    @PutMapping("/{id}/communication-records")
    public ApiResponse<Object> replaceCommunicationRecords(@PathVariable Long id,
                                                           @RequestBody(required = false) List<Map<String, Object>> records,
                                                           HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        requireVisible(id, request);
        if (!canManageCommunication(user)) return ApiResponse.forbidden("仅运营主管可修改正式沟通记录");
        long submittedCount = records == null ? 0 : records.stream()
                .filter(record -> !val(record, "content", "").trim().isBlank())
                .count();
        jdbcTemplate.update("update crm_customer_communication_record set deleted=1 where customer_id=?", id);
        int communicationNo = 0;
        if (records != null) {
            for (Map<String, Object> record : records) {
                String content = val(record, "content", "").trim();
                if (content.isBlank()) continue;
                communicationNo++;
                insertCommunicationRecord(id, communicationNo, record, user);
            }
        }
        jdbcTemplate.update("""
                update crm_customer
                set last_follow_at=now()
                where id=? and deleted=0 and pool_type='private'
                """, id);
        return ApiResponse.ok(Map.of("customerId", id));
    }

    @PostMapping("/communication-records/{recordId}/supplements")
    public ApiResponse<Object> addCommunicationSupplement(@PathVariable Long recordId,
                                                          @RequestBody Map<String, Object> body,
                                                          HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long customerId = jdbcTemplate.queryForObject("""
                select customer_id from crm_customer_communication_record where id=? and deleted=0
                """, Long.class, recordId);
        requireVisible(customerId, request);
        Integer count = jdbcTemplate.queryForObject("""
                select count(*) from crm_customer_communication_supplement where communication_record_id=?
                """, Integer.class, recordId);
        if (count != null && count >= 4) return ApiResponse.badRequest("每条正式沟通记录最多补充四条");
        jdbcTemplate.update("""
                insert into crm_customer_communication_supplement(communication_record_id,content,created_by,created_by_name)
                values(?,?,?,?)
                """, recordId, required(body, "content"), dataScopeService.currentUserId(user),
                dataScopeService.currentRealName(user));
        return ApiResponse.ok(null);
    }

    @PostMapping
    @Transactional
    public ApiResponse<Object> create(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String pool = val(body, "poolType", "public");
        boolean privatePool = "private".equals(pool);
        Long userId = dataScopeService.currentUserId(user);
        String realName = dataScopeService.currentRealName(user);
        Long ownerId = privatePool ? userId : null;
        String ownerName = privatePool ? realName : "";
        String customerCode = privatePool ? nextCustomerCode(user) : "";
        String businessLine = val(body, "businessLine", getBusinessLine(user));
        if (privatePool) validatePrivateRequiredFields(body);
        String customerMarker = privatePool ? requiredPrivateMarkerColor(body) : markerColor(body);
        Object nextFollowDate = privatePool ? privateNextFollowDate(body, customerMarker) : date(body.get("nextFollowDate"));
        validateServiceInterest(required(body, "serviceInterest"));
        String customerMotive = privatePool ? requiredCustomerMotive(body) : val(body, "customerMotive", "");
        String decisionRoles = validateDecisionRoles(val(body, "decisionRoles", ""));
        String source = validateSource(val(body, "source", "电话营销"));
        String duplicateMessage = duplicateCustomerMessage(body, null);
        if (!duplicateMessage.isBlank()) return ApiResponse.badRequest(duplicateMessage);
        enterpriseNameUniquenessService.assertUnique(required(body, "customerName"), null);
        jdbcTemplate.update("""
                insert into crm_customer(customer_code, customer_name, credit_code, contact_name, contact_phone, wechat, address, region,
                  industry, source, service_interest, customer_motive, price_sensitivity, need_clarity, time_urgency, decision_roles,
                  demand_score, demand_level, tags, customer_level, communication_status, status, deal_status, pool_type,
                  owner_id, owner_name, private_started_at, last_private_owner_id, last_private_owner_name,
                  public_source_owner_id, public_source_owner_name, public_source_at, release_reason,
                  protected_until, protected_reason, next_follow_date, release_at, pinned, marker_color,
                  remark, created_by, created_by_name, business_line)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, customerCode, required(body, "customerName"), val(body, "creditCode", ""), required(body, "contactName"),
                required(body, "contactPhone"), val(body, "wechat", ""), val(body, "address", ""), required(body, "region"),
                val(body, "industry", ""), source, required(body, "serviceInterest"), customerMotive,
                validatePriceSensitivity(val(body, "priceSensitivity", "中")),
                validateNeedClarity(val(body, "needClarity", "一般")),
                validateTimeUrgency(val(body, "timeUrgency", "正常")),
                decisionRoles,
                intVal(body, "demandScore", 0), val(body, "demandLevel", ""),
                "", val(body, "customerLevel", "中意向"), communicationStatus(body), val(body, "status", "新客户"),
                val(body, "dealStatus", "未成交"), pool, ownerId, ownerName,
                privatePool ? now() : null, privatePool ? ownerId : null, privatePool ? ownerName : "",
                longOrNull(body.get("publicSourceOwnerId")), val(body, "publicSourceOwnerName", ""),
                dateTime(body.get("publicSourceAt")), val(body, "releaseReason", ""),
                date(body.get("protectedUntil")), val(body, "protectedReason", ""),
                nextFollowDate, privatePool ? LocalDate.now(ZoneId.of("Asia/Shanghai")).plusMonths(2).toString() : null,
                bool(body.get("pinned")), customerMarker, val(body, "remark", ""), userId, realName, businessLine);
        Long id = jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
        insertInitialCommunicationRecords(id, body.get("communicationRecords"), user);
        log(id, "create", "", pool, "", ownerName, "新建客户", user);
        return ApiResponse.ok(Map.of("id", id, "customerCode", customerCode));
    }

    @PutMapping("/{id}")
    @Transactional
    public ApiResponse<Object> update(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (isSubmittedSalesConsultant(user)) {
            return ApiResponse.forbidden("销售顾问提交客户信息后不可修改，请联系运营主管处理");
        }
        validateServiceInterest(required(body, "serviceInterest"));
        String existingPool = jdbcTemplate.queryForObject(
                "select pool_type from crm_customer where id=? and deleted=0", String.class, id);
        boolean privatePool = "private".equals(existingPool);
        if (privatePool) validatePrivateRequiredFields(body);
        String customerMarker = privatePool ? requiredPrivateMarkerColor(body) : markerColor(body);
        Object nextFollowDate = privatePool ? privateNextFollowDate(body, customerMarker) : date(body.get("nextFollowDate"));
        String customerMotive = "private".equals(existingPool) ? requiredCustomerMotive(body) : val(body, "customerMotive", "");
        String decisionRoles = validateDecisionRoles(val(body, "decisionRoles", ""));
        String source = validateSource(val(body, "source", "电话营销"));
        String duplicateMessage = duplicateCustomerMessage(body, id);
        if (!duplicateMessage.isBlank()) return ApiResponse.badRequest(duplicateMessage);
        enterpriseNameUniquenessService.assertUnique(required(body, "customerName"),
                new EnterpriseNameUniquenessService.Ref("crm_customer", id));
        int updated = jdbcTemplate.update("""
                update crm_customer set customer_name=?, credit_code=?, contact_name=?, contact_phone=?, wechat=?, address=?,
                  region=?, industry=?, source=?, service_interest=?, customer_motive=?, price_sensitivity=?, need_clarity=?, time_urgency=?,
                  decision_roles=?, demand_score=?, demand_level=?, tags=?, customer_level=?, communication_status=?, status=?,
                  deal_status=?, protected_until=?, protected_reason=?, next_follow_date=?, pinned=?,
                  marker_color=?, remark=?
                where id=? and deleted=0 and (pool_type='public' or owner_id=? or ?)
                """, required(body, "customerName"), val(body, "creditCode", ""), val(body, "contactName", ""),
                val(body, "contactPhone", ""), val(body, "wechat", ""), val(body, "address", ""), val(body, "region", ""),
                val(body, "industry", ""), source, val(body, "serviceInterest", ""), customerMotive,
                validatePriceSensitivity(val(body, "priceSensitivity", "中")),
                validateNeedClarity(val(body, "needClarity", "一般")),
                validateTimeUrgency(val(body, "timeUrgency", "正常")),
                decisionRoles, intVal(body, "demandScore", 0), val(body, "demandLevel", ""),
                "", val(body, "customerLevel", "中意向"), communicationStatus(body), val(body, "status", "新客户"),
                val(body, "dealStatus", "未成交"), date(body.get("protectedUntil")), val(body, "protectedReason", ""),
                nextFollowDate, bool(body.get("pinned")), customerMarker,
                val(body, "remark", ""), id, dataScopeService.currentUserId(user), isManager(user));
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(Map.of("id", id));
    }

    @PostMapping("/{id}/claim")
    @Transactional
    public ApiResponse<Object> claim(@PathVariable Long id,
                                     @RequestBody(required = false) Map<String, Object> body,
                                     HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);
        String realName = dataScopeService.currentRealName(user);
        String customerCode = nextCustomerCode(user);

        // 日认领上限校验：每日最多50条
        int dailyMax = 50;
        int todayClaimCount = getTodayClaimCount(userId);
        if (todayClaimCount >= dailyMax) {
            return ApiResponse.badRequest("今日认领已达上限(" + dailyMax + "条)，请明日再试");
        }

        // 认领原因（可选，不再强制校验）
        String reason = val(body, "reason", "");

        int updated = jdbcTemplate.update("""
                update crm_customer
                set pool_type='private', owner_id=?, owner_name=?, status='已领取',
                    customer_code=ifnull(customer_code, ?), private_started_at=now(),
                    release_at=date_add(curdate(), interval 2 month),
                    last_private_owner_id=?, last_private_owner_name=?,
                    claim_reason=?, protected_until=null, next_follow_date=curdate()
                where id=? and deleted=0 and pool_type='public'
                """, userId, realName, customerCode, userId, realName, reason, id);
        if (updated == 0) return ApiResponse.badRequest("客户不存在或已被领取");

        // 增加日认领计数
        incrementTodayClaimCount(userId);

        // 清除该客户的超时提醒
        jdbcTemplate.update("""
                update crm_follow_timeout_notify set acknowledged=1
                where customer_id=? and acknowledged=0
                """, id);

        String logReason = reason.isBlank() ? "主动认领" : "领取原因：" + reason;
        log(id, "claim", "public", "private", "", realName, logReason, user);
        return ApiResponse.ok(Map.of("id", id, "todayClaimed", todayClaimCount + 1, "dailyMax", dailyMax));
    }

    @PostMapping("/{id}/release")
    public ApiResponse<Object> release(@PathVariable Long id, @RequestBody(required = false) Map<String, Object> body,
                                       HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        String reasonType = val(body, "reasonType", "");
        // 退回原因类型可选：质量差/无意向
        if (!reasonType.isBlank() && !List.of("质量差", "无意向").contains(reasonType)) {
            throw new IllegalArgumentException("退回原因类型无效，可选：质量差、无意向");
        }
        String remark = val(body, "remark", "");
        String reason = reasonType.isBlank() ? "主动释放到公海"
                : (remark.isBlank() ? reasonType : reasonType + "；" + remark);
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select pool_type, owner_id, owner_name
                from crm_customer where id=? and deleted=0
                """, id);
        if (rows.isEmpty()) return ApiResponse.badRequest("客户不存在或已被删除");
        Map<String, Object> old = rows.get(0);
        int updated = releaseCustomer(id, reason, user, false);
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        // 设置3天保护期，原销售独享可见
        jdbcTemplate.update("""
                update crm_customer set protected_until=date_add(curdate(), interval 3 day)
                where id=?
                """, id);
        // 清除该客户的超时提醒
        jdbcTemplate.update("""
                update crm_follow_timeout_notify set acknowledged=1
                where customer_id=? and acknowledged=0
                """, id);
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
                  and ifnull(c.release_at, date_add(date(ifnull(c.private_started_at, c.created_at)), interval 2 month)) < curdate()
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
            String reason = "私域转公海时间到期自动转公海";
            int updated = releaseCustomer(id, reason, user, true);
            if (updated > 0) {
                // 自动释放也设置3天保护期
                jdbcTemplate.update("""
                        update crm_customer set protected_until=date_add(curdate(), interval 3 day)
                        where id=?
                        """, id);
                count += 1;
                log(id, "auto_release", String.valueOf(row.get("pool_type")), "public", String.valueOf(row.get("owner_name")), "",
                        reason, user);
            }
        }
        return ApiResponse.ok(Map.of("released", count));
    }

    @PostMapping("/{id}/assign")
    public ApiResponse<Object> assign(@PathVariable Long id, @RequestBody Map<String, Object> body,
                                      HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (!isManager(user)) return ApiResponse.forbidden("仅运营主管、超级管理员、系统管理员可分配客户");

        Long targetUserId = longOrNull(body.get("targetUserId"));
        if (targetUserId == null) throw new IllegalArgumentException("目标销售人员必填");
        String targetUserName = required(body, "targetUserName");

        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
                select pool_type, owner_id, owner_name
                from crm_customer where id=? and deleted=0
                """, id);
        if (rows.isEmpty()) return ApiResponse.badRequest("客户不存在或已被删除");

        Map<String, Object> old = rows.get(0);
        String customerCode = jdbcTemplate.queryForObject(
                "select ifnull(customer_code,'') from crm_customer where id=?", String.class, id);

        int updated;
        if ("public".equals(String.valueOf(old.get("pool_type")))) {
            // 从公海分配：类似认领，但由管理员操作
            String newCode = customerCode.isBlank() ? nextCustomerCodeForUser(targetUserId) : customerCode;
            updated = jdbcTemplate.update("""
                    update crm_customer
                    set pool_type='private', owner_id=?, owner_name=?, status='已分配',
                        customer_code=ifnull(customer_code, ?), private_started_at=now(),
                        release_at=date_add(curdate(), interval 2 month),
                        last_private_owner_id=?, last_private_owner_name=?,
                        claim_reason='管理员分配', protected_until=null, next_follow_date=curdate()
                    where id=? and deleted=0 and pool_type='public'
                    """, targetUserId, targetUserName, newCode, targetUserId, targetUserName, id);
        } else {
            // 从私域转给另一个销售
            updated = jdbcTemplate.update("""
                    update crm_customer
                    set owner_id=?, owner_name=?, last_private_owner_id=?,
                        last_private_owner_name=?, claim_reason='管理员转分配',
                        private_started_at=now(),
                        release_at=date_add(curdate(), interval 2 month),
                        next_follow_date=curdate()
                    where id=? and deleted=0 and (owner_id=? or ?)
                    """, targetUserId, targetUserName,
                    String.valueOf(old.get("owner_id")), String.valueOf(old.get("owner_name")),
                    id, dataScopeService.currentUserId(user), isManager(user));
        }

        if (updated == 0) return ApiResponse.forbidden("分配失败，客户状态已变更或无权限");
        log(id, "assign", String.valueOf(old.get("pool_type")), "private",
                String.valueOf(old.get("owner_name")), targetUserName,
                "管理员分配：" + val(body, "remark", ""), user);
        return ApiResponse.ok(Map.of("id", id, "assignedTo", targetUserName));
    }

    @GetMapping("/timeout-warnings")
    public ApiResponse<List<Map<String, Object>>> timeoutWarnings(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);

        // 查询3天内即将超时的私域客户（release_at 在1-3天后）
        List<Map<String, Object>> warnings = jdbcTemplate.queryForList("""
                select c.id, c.customer_name customerName,
                       date_format(c.release_at, '%Y-%m-%d') releaseAt,
                       datediff(c.release_at, curdate()) daysLeft,
                       ifnull(n.id, 0) hasNotified
                from crm_customer c
                left join crm_follow_timeout_notify n
                  on n.customer_id=c.id and n.owner_id=c.owner_id
                  and n.notify_type='TIMEOUT_WARN' and n.acknowledged=0
                where c.deleted=0 and c.pool_type='private'
                  and c.owner_id=?
                  and c.release_at is not null
                  and datediff(c.release_at, curdate()) between 1 and 3
                  and ifnull(c.status,'') not in ('已成交')
                  and ifnull(c.deal_status,'未成交') <> '已成交'
                order by c.release_at asc
                """, userId);
        return ApiResponse.ok(warnings);
    }

    @PostMapping("/timeout-warnings/{customerId}/acknowledge")
    public ApiResponse<Object> acknowledgeTimeout(@PathVariable Long customerId, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);

        // 已存在未确认记录则更新，否则插入
        int existing = jdbcTemplate.update("""
                update crm_follow_timeout_notify set acknowledged=1
                where customer_id=? and owner_id=? and notify_type='TIMEOUT_WARN' and acknowledged=0
                """, customerId, userId);
        if (existing == 0) {
            jdbcTemplate.update("""
                    insert into crm_follow_timeout_notify(customer_id, owner_id, notify_type, warned_at, acknowledged)
                    values(?, ?, 'TIMEOUT_WARN', now(), 1)
                    """, customerId, userId);
        }
        return ApiResponse.ok(null);
    }

    @PutMapping("/{id}/private-fields")
    public ApiResponse<Object> updatePrivateFields(@PathVariable Long id, @RequestBody Map<String, Object> body,
                                                    HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        requireVisible(id, request);

        String stage = val(body, "opportunityStage", "");
        if (!stage.isBlank() && !List.of("初步沟通", "需求确认", "报价", "谈判", "签约", "赢单", "丢单").contains(stage)) {
            throw new IllegalArgumentException("商机阶段无效");
        }
        String lossReason = val(body, "lossReason", "");
        if ("丢单".equals(stage) && lossReason.isBlank()) {
            throw new IllegalArgumentException("丢单时必须填写原因");
        }

        int updated = jdbcTemplate.update("""
                update crm_customer
                set opportunity_stage=?, estimated_amount=?, expected_close_date=?,
                    tags=?, loss_reason=?, next_follow_date=coalesce(?, next_follow_date)
                where id=? and deleted=0 and (owner_id=? or ?)
                """, stage.isBlank() ? null : stage,
                decOrNull(body.get("estimatedAmount")),
                date(body.get("expectedCloseDate")),
                val(body, "tags", ""),
                lossReason.isBlank() ? null : lossReason,
                date(body.get("nextFollowDate")),
                id, dataScopeService.currentUserId(user), isManager(user));
        if (updated == 0) return ApiResponse.forbidden("record not found or forbidden");
        return ApiResponse.ok(Map.of("id", id));
    }

    private int releaseCustomer(Long id, String reason, Map<String, Object> user, boolean autoRelease) {
        String status = autoRelease ? "超期释放" : "公海待开发";
        return jdbcTemplate.update("""
                update crm_customer
                set pool_type='public', owner_id=null, owner_name='', status=?, pinned=0,
                    public_source_owner_id=last_private_owner_id,
                    public_source_owner_name=last_private_owner_name,
                    public_source_at=now(),
                    release_reason=?
                where id=? and deleted=0 and pool_type='private' and (owner_id=? or ?)
                """, status, reason, id, dataScopeService.currentUserId(user), isManager(user));
    }

    private void requireVisible(Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        Long userId = dataScopeService.currentUserId(user);
        boolean manager = isManager(user);
        String businessLine = getBusinessLine(user);
        Long count = jdbcTemplate.queryForObject("""
                select count(*)
                from crm_customer
                where id=? and deleted=0
                  and (
                    pool_type='private' and (
                      owner_id=? or (? and ifnull(business_line,'sales')=?)
                    )
                    or
                    pool_type='public' and ifnull(business_line,'sales')=? and (
                      ifnull(protected_until,'1900-01-01')<curdate() or last_private_owner_id=?
                    )
                  )
                """, Long.class, id, userId, manager, businessLine, businessLine, userId);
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
        return dataScopeService.canViewAll(user);
    }

    private String getBusinessLine(Map<String, Object> user) {
        if (authService.hasRole(user, "investment_manager") || authService.hasRole(user, "investment_consultant")) {
            return "investment";
        }
        return "sales";
    }

    private String required(Map<String, Object> p, String key) {
        String value = val(p, key, "");
        if (value.isBlank()) throw new IllegalArgumentException(key + " is required");
        return value;
    }

    private String requiredCustomerMotive(Map<String, Object> body) {
        String value = val(body, "customerMotive", "").trim();
        if (value.isBlank()) throw new IllegalArgumentException("客户实际需求不能为空");
        List<String> allowed = List.of("投标", "验厂", "供应商准入", "平台入驻", "续期换证", "合规补齐", "决策链复杂", "观望培育");
        for (String item : value.split("[,，、;；]")) {
            String trimmed = item.trim();
            if (trimmed.isBlank()) continue;
            if (!allowed.contains(trimmed)) throw new IllegalArgumentException("客户实际需求不在允许范围内");
        }
        return value;
    }

    private String validatePriceSensitivity(String value) {
        String normalized = value == null || value.isBlank() ? "中" : value.trim();
        if (!List.of("高", "中", "低").contains(normalized)) throw new IllegalArgumentException("价格敏感度不在允许范围内");
        return normalized;
    }

    private String validateNeedClarity(String value) {
        String normalized = value == null || value.isBlank() ? "一般" : value.trim();
        if (!List.of("明确", "一般", "模糊").contains(normalized)) throw new IllegalArgumentException("需求明确度不在允许范围内");
        return normalized;
    }

    private String validateTimeUrgency(String value) {
        String normalized = value == null || value.isBlank() ? "正常" : value.trim();
        if (!List.of("紧急", "正常", "暂不急").contains(normalized)) throw new IllegalArgumentException("时间紧迫度不在允许范围内");
        return normalized;
    }

    private String validateDecisionRoles(String value) {
        if (value == null || value.isBlank()) return "";
        List<String> allowed = List.of("企业负责人", "财务或行政负责人", "项目负责人");
        for (String item : value.split("[,，、;；]")) {
            String trimmed = item.trim();
            if (trimmed.isBlank()) continue;
            if (!allowed.contains(trimmed)) throw new IllegalArgumentException("决策人不在允许范围内");
        }
        return value;
    }

    private int intVal(Map<String, Object> body, String key, int fallback) {
        try {
            Object value = body == null ? null : body.get(key);
            if (value == null || String.valueOf(value).isBlank()) return fallback;
            return Integer.parseInt(String.valueOf(value));
        } catch (Exception e) {
            return fallback;
        }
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
        return remark.isBlank() ? reason : reason + "；" + remark;
    }

    private int getTodayClaimCount(Long userId) {
        Integer count = jdbcTemplate.queryForObject("""
                select coalesce(max(claim_count), 0) from crm_daily_claim_counter
                where user_id=? and claim_date=curdate()
                """, Integer.class, userId);
        return count == null ? 0 : count;
    }

    private void incrementTodayClaimCount(Long userId) {
        jdbcTemplate.update("""
                insert into crm_daily_claim_counter(user_id, claim_date, claim_count)
                values(?, curdate(), 1)
                on duplicate key update claim_count=claim_count+1
                """, userId);
    }

    private Object date(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private Object dateTime(Object value) {
        return value == null || String.valueOf(value).isBlank() ? null : value;
    }

    private boolean bool(Object value) {
        if (value instanceof Boolean bool) return bool;
        if (value instanceof Number number) return number.intValue() != 0;
        return "true".equalsIgnoreCase(String.valueOf(value)) || "1".equals(String.valueOf(value));
    }

    private String markerColor(Map<String, Object> body) {
        String color = val(body, "markerColor", "");
        if (color.isBlank()) color = val(body, "marker_color", "");
        return color;
    }

    private String requiredPrivateMarkerColor(Map<String, Object> body) {
        String color = markerColor(body);
        if (!List.of("high", "middle", "low", "none").contains(color)) {
            throw new IllegalArgumentException("请选择有效的意向标记");
        }
        return color;
    }

    private void validatePrivateRequiredFields(Map<String, Object> body) {
        required(body, "industry");
        requiredCustomerMotive(body);
        validateTimeUrgency(required(body, "timeUrgency"));
        validateNeedClarity(required(body, "needClarity"));
        validateDecisionRoles(required(body, "decisionRoles"));
        validatePriceSensitivity(required(body, "priceSensitivity"));
    }

    private Object privateNextFollowDate(Map<String, Object> body, String markerColor) {
        Object provided = date(body.get("nextFollowDate"));
        if (provided != null) return provided;
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Shanghai"));
        if ("high".equals(markerColor) || "middle".equals(markerColor)) return today.plusDays(1).toString();
        if ("low".equals(markerColor)) return today.plusDays(5).toString();
        return null;
    }

    private String communicationStatus(Map<String, Object> body) {
        String value = val(body, "communicationStatus", "");
        return value.isBlank() ? "第一次沟通" : value;
    }

    private String duplicateCustomerMessage(Map<String, Object> body, Long excludeId) {
        Map<String, Object> result = duplicateCustomerResult(body, excludeId);
        List<String> duplicates = new ArrayList<>();
        if (Boolean.TRUE.equals(result.get("duplicateName"))) duplicates.add("客户名称");
        if (Boolean.TRUE.equals(result.get("duplicatePhone"))) duplicates.add("联系电话");
        return duplicates.isEmpty() ? "" : String.join("和", duplicates) + "已存在，不能重复录入";
    }

    private Map<String, Object> duplicateCustomerResult(Map<String, Object> body, Long excludeId) {
        String customerName = normalizeName(val(body, "customerName", ""));
        String contactPhone = normalizePhone(val(body, "contactPhone", ""));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("duplicateName", false);
        result.put("duplicatePhone", false);
        result.put("matches", List.of());
        if (customerName.isBlank() && contactPhone.isBlank()) return result;

        String sql = """
                select id, customer_name customerName, contact_phone contactPhone, pool_type poolType, owner_name ownerName
                from crm_customer
                where deleted=0
                  and ((?<>'' and trim(customer_name)=?)
                    or (?<>'' and replace(replace(replace(replace(ifnull(contact_phone,''),' ',''),'-',''),'(',''),')','')=?))
                """;
        List<Object> args = new ArrayList<>(List.of(customerName, customerName, contactPhone, contactPhone));
        if (excludeId != null) {
            sql += " and id<>?";
            args.add(excludeId);
        }
        sql += " order by updated_at desc limit 10";

        List<Map<String, Object>> matches = jdbcTemplate.queryForList(sql, args.toArray()).stream().map(row -> {
            boolean nameMatched = !customerName.isBlank() && customerName.equals(normalizeName(String.valueOf(row.getOrDefault("customerName", ""))));
            boolean phoneMatched = !contactPhone.isBlank() && contactPhone.equals(normalizePhone(String.valueOf(row.getOrDefault("contactPhone", ""))));
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.get("id"));
            item.put("customerName", row.get("customerName"));
            item.put("contactPhone", maskPhone(String.valueOf(row.getOrDefault("contactPhone", ""))));
            item.put("poolType", row.get("poolType"));
            item.put("ownerName", row.get("ownerName"));
            item.put("matchFields", List.of(nameMatched ? "name" : "", phoneMatched ? "phone" : "").stream().filter(s -> !s.isBlank()).toList());
            return item;
        }).toList();
        boolean duplicateName = matches.stream().anyMatch(row -> ((List<?>) row.get("matchFields")).contains("name"));
        boolean duplicatePhone = matches.stream().anyMatch(row -> ((List<?>) row.get("matchFields")).contains("phone"));
        result.put("duplicateName", duplicateName);
        result.put("duplicatePhone", duplicatePhone);
        result.put("matches", matches);
        return result;
    }

    private String normalizeName(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }

    private String normalizePhone(String value) {
        return value == null ? "" : value.replaceAll("[\\s\\-()（）]", "").trim();
    }

    private String maskPhone(String value) {
        String normalized = normalizePhone(value);
        if (normalized.length() < 7) return value == null ? "" : value;
        return normalized.substring(0, 3) + "****" + normalized.substring(normalized.length() - 4);
    }

    private String now() {
        return LocalDateTime.now().toString().replace('T', ' ');
    }

    private Long longOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        try {
            return Long.parseLong(String.valueOf(value).trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private Object decOrNull(Object value) {
        if (value == null || String.valueOf(value).isBlank()) return null;
        return value;
    }

    private String nextCustomerCodeForUser(Long userId) {
        String initials = jdbcTemplate.queryForObject(
                "select upper(ifnull(nullif(name_initials,''),username)) from sys_user where id=?",
                String.class, userId);
        initials = initials == null ? "USER" : initials.replaceAll("[^A-Z0-9]", "");
        if (initials.isBlank()) initials = "USER";
        int year = LocalDate.now().getYear();
        int updated = jdbcTemplate.update("""
                update crm_customer_number_sequence
                set current_value=current_value+1 where initials=? and seq_year=?
                """, initials, year);
        if (updated == 0) {
            jdbcTemplate.update("""
                    insert into crm_customer_number_sequence(initials,seq_year,current_value)
                    values(?,?,1)
                    """, initials, year);
        }
        Integer sequence = jdbcTemplate.queryForObject("""
                select current_value from crm_customer_number_sequence where initials=? and seq_year=?
                """, Integer.class, initials, year);
        return initials + year + String.format("%04d", sequence == null ? 1 : sequence);
    }

    private String nextCustomerCode(Map<String, Object> user) {
        long userId = dataScopeService.currentUserId(user);
        String initials = jdbcTemplate.queryForObject(
                "select upper(ifnull(nullif(name_initials,''),username)) from sys_user where id=?",
                String.class, userId);
        initials = initials == null ? "USER" : initials.replaceAll("[^A-Z0-9]", "");
        if (initials.isBlank()) initials = "USER";
        int year = LocalDate.now().getYear();
        int updated = jdbcTemplate.update("""
                update crm_customer_number_sequence
                set current_value=current_value+1 where initials=? and seq_year=?
                """, initials, year);
        if (updated == 0) {
            jdbcTemplate.update("""
                    insert into crm_customer_number_sequence(initials,seq_year,current_value)
                    values(?,?,1)
                    """, initials, year);
        }
        Integer sequence = jdbcTemplate.queryForObject("""
                select current_value from crm_customer_number_sequence where initials=? and seq_year=?
                """, Integer.class, initials, year);
        return initials + year + String.format("%04d", sequence == null ? 1 : sequence);
    }

    private void insertInitialCommunicationRecords(Long customerId, Object raw, Map<String, Object> user) {
        if (!(raw instanceof List<?> records)) return;
        int inserted = 0;
        for (Object value : records) {
            if (!(value instanceof Map<?, ?> item)) continue;
            @SuppressWarnings("unchecked")
            Map<String, Object> record = (Map<String, Object>) item;
            if (val(record, "content", "").isBlank()) continue;
            inserted++;
            insertCommunicationRecord(customerId, inserted, record, user);
        }
    }

    private Long insertCommunicationRecord(Long customerId, int communicationNo, Map<String, Object> record,
                                           Map<String, Object> user) {
        jdbcTemplate.update("""
                insert into crm_customer_communication_record(customer_id,communication_no,communication_time,
                  communication_method,content,operator_id,operator_name)
                values(?,?,?,?,?,?,?)
                """, customerId, communicationNo, now(),
                communicationMethod(val(record, "communicationMethod", "电话")), required(record, "content"),
                dataScopeService.currentUserId(user), dataScopeService.currentRealName(user));
        jdbcTemplate.update("update crm_customer set last_follow_at=now() where id=?", customerId);
        return jdbcTemplate.queryForObject("select last_insert_id()", Long.class);
    }

    private boolean isSubmittedSalesConsultant(Map<String, Object> user) {
        return authService.hasRole(user, "sales_consultant") && !canManageCommunication(user);
    }

    private boolean canManageCommunication(Map<String, Object> user) {
        return authService.isSystemAdmin(user) || authService.hasRole(user, "super_admin")
                || authService.hasRole(user, "operation_manager");
    }

    private String communicationMethod(String method) {
        if (!List.of("电话", "微信", "现场拜访").contains(method)) {
            throw new IllegalArgumentException("沟通方式无效");
        }
        return method;
    }

    private void validateServiceInterest(String value) {
        List<String> selected = List.of(value.split("[、,，;；]"));
        boolean hasIso9001 = selected.stream().anyMatch(s -> s.contains("ISO9001"));
        boolean hasIsoSystem = selected.stream().anyMatch(s -> s.equals("ISO三体系"));
        if (hasIso9001 && hasIsoSystem) {
            throw new IllegalArgumentException("ISO9001与ISO三体系只能选择一个");
        }
        List<String> allowed = List.of("ISO9001", "ISO9001质量管理体系", "ISO三体系", "AAA信用认证", "AAA信用等级企业",
                "国军标", "商标", "商标注册", "软件著作权", "软件著作权申报",
                "实用新型", "发明专利", "高新企业",
                "工程建设体系-50430", "ISO27001信息安全", "ISO22000食品安全",
                "HSE健康安全环境体系", "HACCP危害分析关键控制点",
                "综合服务认证", "企业资质办理", "企业联系认证", "其他");
        if (selected.stream().anyMatch(item -> !allowed.contains(item.trim()))) {
            throw new IllegalArgumentException("意向业务包含无效选项");
        }
    }

    private String validateSource(String source) {
        if (!List.of("客户转介绍", "电话营销", "公海捞回").contains(source)) {
            throw new IllegalArgumentException("客户数据来源无效");
        }
        return source;
    }

    private void seedNameInitials() {
        jdbcTemplate.update("update sys_user set name_initials='ADMIN' where username='admin' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='WX' where username='weixin' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='WSJ' where username='weishijie' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='CYX' where username='chenyuxuan' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='LWH' where username='linwenhao' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='ZJM' where username='zhaojiaming' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='LYT' where username='liyutong' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='ZSQ' where username='zhangsiqi' and ifnull(name_initials,'')=''");
        jdbcTemplate.update("update sys_user set name_initials='WRX' where username='wangruoxi' and ifnull(name_initials,'')=''");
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

    private void addUniqueIndex(String table, String indexName, String column) {
        Integer exists = jdbcTemplate.queryForObject("""
                select count(*) from information_schema.statistics
                where table_schema=database() and table_name=? and index_name=?
                """, Integer.class, table, indexName);
        if (exists == null || exists == 0) {
            jdbcTemplate.execute("alter table " + table + " add unique index " + indexName + "(" + column + ")");
        }
    }

    // ======================== 客户删除（管理员验证 + 数据备份 + 审计） ========================

    @PostMapping("/verify-admin")
    public ApiResponse<Map<String, Object>> verifyAdmin(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        String username = val(body, "username");
        String password = val(body, "password");
        String operationType = val(body, "operationType");
        String targetType = val(body, "targetType", "CRM_CUSTOMER");
        if (username.isBlank() || password.isBlank()) return ApiResponse.badRequest("管理员账号和密码不能为空");

        String ip = clientIp(request);
        Long failCount = jdbcTemplate.queryForObject(
                "select count(*) from sys_audit_log where action='VERIFY_ADMIN_CRM' and result='FAILURE' and ip_address=? and created_at > date_sub(now(), interval 5 minute)",
                Long.class, ip);
        if (failCount != null && failCount >= 5) return ApiResponse.fail("验证失败次数过多，请稍后再试");

        List<Map<String, Object>> adminRows = jdbcTemplate.queryForList(
                "select id, username, password, real_name, role_code, status from sys_user where username=? and status='enabled'", username);
        if (adminRows.isEmpty()) {
            crmAuditLog(null, "VERIFY_ADMIN_CRM", "USER", user, null, "管理员验证失败：账号不存在", "FAILURE", "bad credentials", request);
            return ApiResponse.fail("管理员账号或密码错误");
        }
        Map<String, Object> admin = adminRows.get(0);
        if (!com.yidong.icoa.util.PasswordUtil.matches(password, String.valueOf(admin.get("password")))) {
            crmAuditLog(null, "VERIFY_ADMIN_CRM", "USER", user, admin, "管理员验证失败：密码错误", "FAILURE", "bad credentials", request);
            return ApiResponse.fail("管理员账号或密码错误");
        }
        String role = String.valueOf(admin.get("role_code"));
        if (!"system_admin".equals(role) && !"admin".equals(String.valueOf(admin.get("username")))) {
            crmAuditLog(null, "VERIFY_ADMIN_CRM", "USER", user, admin, "管理员验证失败：非系统管理员", "FAILURE", "not system admin", request);
            return ApiResponse.fail("仅系统管理员可授权此操作");
        }

        String token = UUID.randomUUID().toString().replace("-", "");
        jdbcTemplate.update(
                "insert into admin_verify_tokens(token, admin_id, admin_name, operator_id, operation_type, target_type, target_ids_hash, used, expires_at) values(?,?,?,?,?,?,?,0,date_add(now(), interval 5 minute))",
                token, admin.get("id"), admin.get("real_name"), user.get("id"), operationType, targetType,
                idsHash(extractLongIds(body.get("targetIds"))));
        crmAuditLog(null, "VERIFY_ADMIN_CRM", "USER", user, admin, "管理员验证通过", "SUCCESS", null, request);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("confirmToken", token);
        result.put("adminName", String.valueOf(admin.get("real_name")));
        result.put("expiresIn", 300);
        return ApiResponse.ok(result);
    }

    @PostMapping("/{id}/delete")
    @Transactional
    public ApiResponse<Object> deleteCustomer(@PathVariable Long id, @RequestBody Map<String, Object> body,
                                              HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!authService.isSystemAdmin(user)) return ApiResponse.forbidden("仅系统管理员可删除客户");

        String confirmToken = val(body, "confirmToken");
        String reason = val(body, "reason", "手动删除");

        List<Long> ids = List.of(id);
        Map<String, Object> admin = consumeAdminToken(confirmToken, "crm-customer-delete", "CRM_CUSTOMER", ids, user);
        String backupBatchId = backupCustomers(ids, reason, user, admin);

        List<Map<String, Object>> cust = jdbcTemplate.queryForList("select customer_name from crm_customer where id=? and deleted=0", id);
        String custName = cust.isEmpty() ? "未知" : String.valueOf(cust.get(0).get("customer_name"));

        jdbcTemplate.update("update crm_customer set deleted=1 where id=? and deleted=0", id);
        jdbcTemplate.update("update crm_customer_communication_record set deleted=1 where customer_id=?", id);

        crmAuditLog(null, "DELETE_CUSTOMER", "CRM_CUSTOMER", user, admin,
                "删除客户「" + custName + "」原因：" + reason + " 备份批次：" + backupBatchId, "SUCCESS", null, request);
        return ApiResponse.ok(Map.of("deleted", true, "backupBatchId", backupBatchId, "customerName", custName));
    }

    @PostMapping("/batch-delete")
    @Transactional
    public ApiResponse<Map<String, Object>> batchDeleteCustomers(@RequestBody Map<String, Object> body,
                                                                  HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null) return ApiResponse.unauthorized("login expired");
        if (!authService.isSystemAdmin(user)) return ApiResponse.forbidden("仅系统管理员可批量删除客户");

        List<Long> reportIds = extractLongIds(body.get("reportIds"));
        if (reportIds.isEmpty()) return ApiResponse.badRequest("请选择要删除的客户");
        if (reportIds.size() > 1000) return ApiResponse.badRequest("单次最多删除1000条");

        String confirmToken = val(body, "confirmToken");
        String reason = val(body, "reason", "批量删除");
        Map<String, Object> admin = consumeAdminToken(confirmToken, "crm-customer-batch-delete", "CRM_CUSTOMER", reportIds, user);
        String backupBatchId = backupCustomers(reportIds, reason, user, admin);

        int deleted = 0;
        for (Long id : reportIds) {
            int affected = jdbcTemplate.update("update crm_customer set deleted=1 where id=? and deleted=0", id);
            if (affected > 0) {
                jdbcTemplate.update("update crm_customer_communication_record set deleted=1 where customer_id=?", id);
                deleted++;
            }
        }

        crmAuditLog(null, "BATCH_DELETE_CUSTOMER", "CRM_CUSTOMER", user, admin,
                "批量删除客户 " + deleted + " 条，备份批次：" + backupBatchId, "SUCCESS", null, request);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("deletedCount", deleted);
        result.put("backupBatchId", backupBatchId);
        return ApiResponse.ok(result);
    }

    // ======================== 删除辅助方法 ========================

    private Map<String, Object> consumeAdminToken(String confirmToken, String operationType, String targetType,
                                                   List<Long> ids, Map<String, Object> user) {
        if (confirmToken == null || confirmToken.isBlank()) throw new IllegalArgumentException("管理员验证已过期，请重新验证");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select * from admin_verify_tokens where token=? and used=0 and expires_at > now() and operator_id=?",
                confirmToken, user.get("id"));
        if (rows.isEmpty()) throw new IllegalArgumentException("管理员验证已过期，请重新验证");
        Map<String, Object> row = rows.get(0);
        String savedOp = String.valueOf(row.get("operation_type") == null ? "" : row.get("operation_type"));
        String savedTarget = String.valueOf(row.get("target_type") == null ? "" : row.get("target_type"));
        String savedHash = String.valueOf(row.get("target_ids_hash") == null ? "" : row.get("target_ids_hash"));
        if (!savedOp.isBlank() && !savedOp.equals(operationType)) throw new IllegalArgumentException("操作类型不匹配，请重新验证");
        if (!savedTarget.isBlank() && !savedTarget.equals(targetType)) throw new IllegalArgumentException("目标类型不匹配，请重新验证");
        if (!savedHash.isBlank() && !savedHash.equals(idsHash(ids))) throw new IllegalArgumentException("操作记录不匹配，请重新验证");
        jdbcTemplate.update("update admin_verify_tokens set used=1 where token=?", confirmToken);
        return Map.of("id", row.get("admin_id"), "real_name", row.get("admin_name"));
    }

    private String backupCustomers(List<Long> ids, String reason, Map<String, Object> user, Map<String, Object> admin) {
        String batchId = "BAK-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-"
                + UUID.randomUUID().toString().replace("-", "").substring(0, 4).toUpperCase();
        for (Long id : ids) {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from crm_customer where id=?", id);
            if (rows.isEmpty()) continue;
            Map<String, Object> row = rows.get(0);
            // 附加沟通记录
            List<Map<String, Object>> comms = jdbcTemplate.queryForList(
                    "select * from crm_customer_communication_record where customer_id=? and deleted=0", id);
            row.put("_communication_records", comms);
            String reportJson = toJson(row);
            jdbcTemplate.update(
                    "insert into report_backups(backup_batch_id, report_id, report_data, report_name, backup_reason, operator_id, operator_name, admin_id, admin_name, data_size, target_type) values(?,?,?,?,?,?,?,?,?,?,?)",
                    batchId, id, reportJson, String.valueOf(row.get("customer_name")), reason,
                    user.get("id"), String.valueOf(user.getOrDefault("real_name", "")),
                    admin.get("id"), admin.get("real_name"),
                    reportJson.getBytes(StandardCharsets.UTF_8).length, "CRM_CUSTOMER");
        }
        return batchId;
    }

    private void crmAuditLog(Long customerId, String action, String targetType, Map<String, Object> user,
                              Map<String, Object> adminUser, String summary, String result, String errorMessage,
                              HttpServletRequest request) {
        try {
            jdbcTemplate.update(
                    "insert into sys_audit_log(action, target_type, target_ids, backup_batch_id, operator_id, operator_name, admin_id, admin_name, summary, result, error_message, ip_address, user_agent) values(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    action, targetType, customerId != null ? String.valueOf(customerId) : "[]", null,
                    user.get("id"), String.valueOf(user.getOrDefault("real_name", "")),
                    adminUser != null ? adminUser.get("id") : null,
                    adminUser != null ? adminUser.get("real_name") : null,
                    summary, result, errorMessage,
                    clientIp(request), request.getHeader("User-Agent"));
        } catch (Exception ignored) {}
    }

    private String idsHash(List<Long> ids) {
        try {
            List<Long> sorted = new ArrayList<>(ids);
            sorted.sort(Long::compareTo);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(sorted.toString().getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) { return ""; }
    }

    @SuppressWarnings("unchecked")
    private List<Long> extractLongIds(Object value) {
        List<Long> result = new ArrayList<>();
        if (value instanceof List<?> rawList) {
            for (Object item : rawList) {
                if (item instanceof Number) result.add(((Number) item).longValue());
                else if (item instanceof Map) {
                    Object idField = ((Map<String, Object>) item).get("id");
                    if (idField != null) try { result.add(Long.parseLong(String.valueOf(idField))); } catch (Exception ignored) {}
                } else if (item != null) try { result.add(Long.parseLong(String.valueOf(item))); } catch (Exception ignored) {}
            }
        }
        return result;
    }

    private String toJson(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException e) { return "{}"; }
    }

    private String val(Map<String, Object> body, String key) { return val(body, key, ""); }

    private String val(Map<String, Object> body, String key, String fallback) {
        Object value = body.get(key);
        return value == null ? fallback : String.valueOf(value);
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) return forwarded.split(",")[0].trim();
        return request.getRemoteAddr();
    }
}
