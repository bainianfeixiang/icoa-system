package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/business-files")
public class BusinessFileController {
    private static final Set<String> ALLOWED_TYPES = Set.of("PROJECT", "PAPER", "CERT", "CONTRACT", "TRADEMARK", "OPPORTUNITY");

    private final JdbcTemplate jdbcTemplate;
    private final DataScopeService dataScopeService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public BusinessFileController(JdbcTemplate jdbcTemplate, DataScopeService dataScopeService) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataScopeService = dataScopeService;
    }

    @PostConstruct
    public void ensureSchema() {
        jdbcTemplate.execute("""
                create table if not exists biz_business_file (
                  id bigint primary key auto_increment,
                  biz_type varchar(64) not null,
                  biz_id bigint not null,
                  file_category varchar(64) not null,
                  file_name varchar(255) not null,
                  file_type varchar(100) default null,
                  file_path varchar(500) not null,
                  file_url varchar(500) not null,
                  file_size bigint default 0,
                  uploaded_at datetime not null default current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_business_file_ref (biz_type, biz_id),
                  index idx_business_file_category (file_category)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('businessFiles:view','业务资料查看','button',null,'GET:/api/business-files/**',82),
                ('businessFiles:write','业务资料维护','button','businessFiles:view','POST:/api/business-files/**;DELETE:/api/business-files/**',83)
                """);
        jdbcTemplate.update("update sys_permission set perm_name='业务资料查看' where perm_code='businessFiles:view'");
        jdbcTemplate.update("update sys_permission set perm_name='业务资料维护' where perm_code='businessFiles:write'");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code in ('businessFiles:view','businessFiles:write')");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) values ('super_admin','businessFiles:view'),('super_admin','businessFiles:write'),('operation_manager','businessFiles:view'),('operation_manager','businessFiles:write'),('investment_manager','businessFiles:view'),('sales_consultant','businessFiles:view'),('investment_consultant','businessFiles:view')");
    }

    @GetMapping("/{bizType}/{bizId}")
    public ApiResponse<List<Map<String, Object>>> list(@PathVariable String bizType, @PathVariable Long bizId) {
        String type = normalizeType(bizType);
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select id, biz_type, biz_id, file_category, file_name, file_type, file_url, file_size, uploaded_at,
                       concat('/icoa/api/business-files/download/', id) download_url
                from biz_business_file
                where deleted=0 and biz_type=? and biz_id=?
                order by uploaded_at desc
                """, type, bizId));
    }

    @PostMapping("/{bizType}/{bizId}")
    public ApiResponse<Object> upload(@PathVariable String bizType,
                                      @PathVariable Long bizId,
                                      @RequestParam(defaultValue = "其他资料") String fileCategory,
                                      @RequestParam("file") MultipartFile file,
                                      HttpServletRequest request) throws Exception {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user.isEmpty()) return ApiResponse.unauthorized("请先登录");
        String type = normalizeType(bizType);
        Files.createDirectories(Path.of(uploadDir, "business-files", type.toLowerCase()));
        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + originalName.replaceAll("[\\\\/]+", "_");
        Path target = Path.of(uploadDir, "business-files", type.toLowerCase(), safeName);
        file.transferTo(target);
        String url = "/icoa/uploads/business-files/" + type.toLowerCase() + "/" + safeName;
        jdbcTemplate.update("""
                insert into biz_business_file(biz_type, biz_id, file_category, file_name, file_type, file_path, file_url, file_size)
                values(?,?,?,?,?,?,?,?)
                """, type, bizId, fileCategory, originalName, file.getContentType(), target.toString(), url, file.getSize());
        return ApiResponse.ok(Map.of("url", url));
    }

    @DeleteMapping("/{fileId}")
    public ApiResponse<Object> delete(@PathVariable Long fileId, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user.isEmpty()) return ApiResponse.unauthorized("请先登录");
        // 查询文件记录所属的业务实体，校验用户是否有权限删除
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "select biz_type, biz_id from biz_business_file where id=? and deleted=0", fileId);
        if (rows.isEmpty()) return ApiResponse.ok(null);
        String bizType = String.valueOf(rows.get(0).get("biz_type"));
        Long bizId = Long.valueOf(String.valueOf(rows.get(0).get("biz_id")));
        if (!canDeleteFile(user, bizType, bizId)) {
            return ApiResponse.forbidden("无权删除该文件");
        }
        jdbcTemplate.update("update biz_business_file set deleted=1 where id=?", fileId);
        return ApiResponse.ok(null);
    }

    private boolean canDeleteFile(Map<String, Object> user, String bizType, Long bizId) {
        if (dataScopeService.canViewAll(user)) return true;
        if (bizId == null) return false;
        // 只允许删除自己负责的业务实体下的文件
        String scope = dataScopeService.scopeCondition(user, "", true);
        String table = switch (bizType) {
            case "PROJECT" -> "biz_project";
            case "PAPER" -> "biz_paper_tracking";
            case "CERT" -> "biz_certification";
            case "CONTRACT" -> "biz_contract";
            case "TRADEMARK" -> "biz_trademark_tracking";
            case "OPPORTUNITY" -> "biz_opportunity";
            default -> null;
        };
        if (table == null) return false;
        Long count = jdbcTemplate.queryForObject(
                "select count(*) from " + table + " where id=? and deleted=0 and " + scope, Long.class, bizId);
        return count != null && count > 0;
    }

    private String normalizeType(String raw) {
        String value = raw == null ? "" : raw.trim().toUpperCase();
        if (!ALLOWED_TYPES.contains(value)) {
            throw new IllegalArgumentException("Unsupported biz type: " + raw);
        }
        return value;
    }
}
