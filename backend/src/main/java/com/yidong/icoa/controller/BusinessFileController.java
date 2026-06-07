package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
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

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public BusinessFileController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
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
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'admin', perm_code from sys_permission where perm_code in ('businessFiles:view','businessFiles:write')");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) values ('operator','businessFiles:view'),('operator','businessFiles:write'),('viewer','businessFiles:view')");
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
                                      @RequestParam("file") MultipartFile file) throws Exception {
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
    public ApiResponse<Object> delete(@PathVariable Long fileId) {
        jdbcTemplate.update("update biz_business_file set deleted=1 where id=?", fileId);
        return ApiResponse.ok(null);
    }

    private String normalizeType(String raw) {
        String value = raw == null ? "" : raw.trim().toUpperCase();
        if (!ALLOWED_TYPES.contains(value)) {
            throw new IllegalArgumentException("Unsupported biz type: " + raw);
        }
        return value;
    }
}
