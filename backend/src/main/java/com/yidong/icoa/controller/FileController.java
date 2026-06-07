package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
public class FileController {
    private final JdbcTemplate jdbcTemplate;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public FileController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> list() {
        return ApiResponse.ok(jdbcTemplate.queryForList("""
                select f.id, f.project_id, f.task_id, f.file_name, f.file_type, f.file_url, f.file_size,
                       f.version_no, f.uploader_id, f.uploaded_at, f.remark, f.deleted, p.project_name,
                       concat('/icoa/api/files/download/', f.id) download_url
                from biz_file f left join biz_project p on p.id=f.project_id
                where f.deleted=0
                order by f.uploaded_at desc
                limit 200
                """));
    }

    @PostMapping("/upload")
    public ApiResponse<Object> upload(@RequestParam(required = false) Long projectId, @RequestParam("file") MultipartFile file) throws Exception {
        Files.createDirectories(Path.of(uploadDir));
        String safeName = System.currentTimeMillis() + "-" + file.getOriginalFilename().replaceAll("[\\\\/]+", "_");
        Path target = Path.of(uploadDir, safeName);
        file.transferTo(target);
        String url = "/icoa/uploads/" + safeName;
        jdbcTemplate.update("insert into biz_file(project_id, file_name, file_type, file_path, file_url, file_size) values(?,?,?,?,?,?)",
                projectId, file.getOriginalFilename(), file.getContentType(), target.toString(), url, file.getSize());
        return ApiResponse.ok(Map.of("url", url));
    }
}
