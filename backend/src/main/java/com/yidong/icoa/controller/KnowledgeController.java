package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/knowledge")
public class KnowledgeController {
    private final JdbcTemplate jdbcTemplate;
    private final AuthService authService;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public KnowledgeController(JdbcTemplate jdbcTemplate, AuthService authService) {
        this.jdbcTemplate = jdbcTemplate;
        this.authService = authService;
    }

    @PostConstruct
    public void init() {
        jdbcTemplate.execute("""
                create table if not exists biz_knowledge_file (
                  id bigint primary key auto_increment,
                  title varchar(255) not null,
                  category varchar(100) not null,
                  owner varchar(100) default null,
                  summary varchar(1000) default null,
                  file_name varchar(255) not null,
                  file_type varchar(100) default null,
                  file_path varchar(500) not null,
                  file_url varchar(500) not null,
                  file_size bigint default 0,
                  uploader_id bigint default null,
                  uploader_name varchar(100) default null,
                  uploaded_at datetime not null default current_timestamp,
                  deleted tinyint not null default 0,
                  index idx_knowledge_category (category),
                  index idx_knowledge_uploader (uploader_id),
                  index idx_knowledge_uploaded_at (uploaded_at)
                ) engine=InnoDB default charset=utf8mb4
                """);
        jdbcTemplate.update("""
                insert ignore into sys_permission(perm_code, perm_name, perm_type, parent_code, path_pattern, sort_no)
                values
                ('knowledge:view','知识库查看','menu',null,'GET:/api/knowledge/**',85),
                ('knowledge:write','知识库维护','button','knowledge:view','POST:/api/knowledge/**;DELETE:/api/knowledge/**',86)
                """);
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) values('super_admin','knowledge:view'),('super_admin','knowledge:write'),('operation_manager','knowledge:view'),('operation_manager','knowledge:write'),('investment_manager','knowledge:view'),('investment_manager','knowledge:write'),('sales_consultant','knowledge:view'),('investment_consultant','knowledge:view')");
        jdbcTemplate.update("insert ignore into sys_role_permission(role_code, perm_code) select 'system_admin', perm_code from sys_permission where perm_code like 'knowledge:%'");
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list(@RequestParam(required = false) String category,
                                                       @RequestParam(required = false) String keyword) {
        StringBuilder sql = new StringBuilder("""
                select id, title, category, owner, summary, file_name, file_type as type, file_url as url,
                       concat('/icoa/api/knowledge/download/', id) download_url,
                       file_size, uploader_id, uploader_name as uploader, date_format(uploaded_at, '%Y-%m-%d') as updated
                from biz_knowledge_file
                where deleted=0
                """);
        java.util.ArrayList<Object> args = new java.util.ArrayList<>();
        if (category != null && !category.isBlank() && !"全部".equals(category)) {
            sql.append(" and category=?");
            args.add(category);
        }
        if (keyword != null && !keyword.isBlank()) {
            sql.append(" and (title like ? or category like ? or summary like ?)");
            String like = "%" + keyword + "%";
            args.add(like);
            args.add(like);
            args.add(like);
        }
        sql.append(" order by uploaded_at desc limit 500");
        return ApiResponse.ok(jdbcTemplate.queryForList(sql.toString(), args.toArray()));
    }

    @PostMapping("/upload")
    public ApiResponse<Object> upload(@RequestParam String title,
                                      @RequestParam String category,
                                      @RequestParam(required = false) String owner,
                                      @RequestParam(required = false) String summary,
                                      @RequestParam("file") MultipartFile file,
                                      HttpServletRequest request) throws Exception {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.fail("未登录或登录已失效");
        Files.createDirectories(Path.of(uploadDir, "knowledge"));
        String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safeName = System.currentTimeMillis() + "-" + originalName.replaceAll("[\\\\/]+", "_");
        Path target = Path.of(uploadDir, "knowledge", safeName);
        file.transferTo(target);
        String url = "/icoa/uploads/knowledge/" + safeName;
        jdbcTemplate.update("""
                insert into biz_knowledge_file(title, category, owner, summary, file_name, file_type, file_path, file_url, file_size, uploader_id, uploader_name)
                values(?,?,?,?,?,?,?,?,?,?,?)
                """,
                title, category, owner, summary, originalName, file.getContentType(), target.toString(), url, file.getSize(),
                user.get("id"), user.get("real_name"));
        return ApiResponse.ok(Map.of("url", url));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Object> delete(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = currentUser(request);
        if (user == null) return ApiResponse.fail("未登录或登录已失效");
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("select uploader_id from biz_knowledge_file where id=? and deleted=0", id);
        if (rows.isEmpty()) return ApiResponse.fail("文件不存在或已删除");
        boolean admin = "system_admin".equals(String.valueOf(user.get("role_code"))) || "super_admin".equals(String.valueOf(user.get("role_code")));
        boolean uploader = String.valueOf(user.get("id")).equals(String.valueOf(rows.get(0).get("uploader_id")));
        if (!admin && !uploader) return ApiResponse.fail("仅系统管理员或上传者可以删除该文件");
        jdbcTemplate.update("update biz_knowledge_file set deleted=1 where id=?", id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    private Map<String, Object> currentUser(HttpServletRequest request) {
        String auth = request.getHeader("Authorization");
        if (auth == null || !auth.startsWith("Bearer ")) return null;
        return authService.userByToken(auth.substring(7));
    }
}
