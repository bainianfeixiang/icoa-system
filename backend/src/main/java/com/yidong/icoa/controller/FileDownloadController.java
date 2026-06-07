package com.yidong.icoa.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class FileDownloadController {
    private final JdbcTemplate jdbcTemplate;

    @Value("${icoa.upload-dir}")
    private String uploadDir;

    public FileDownloadController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/files/download/{id}")
    public ResponseEntity<FileSystemResource> downloadProjectFile(@PathVariable Long id) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "select file_name, file_type, file_path from biz_file where id=? and deleted=0", id);
        return response(row);
    }

    @GetMapping("/business-files/download/{id}")
    public ResponseEntity<FileSystemResource> downloadBusinessFile(@PathVariable Long id) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "select file_name, file_type, file_path from biz_business_file where id=? and deleted=0", id);
        return response(row);
    }

    @GetMapping("/knowledge/download/{id}")
    public ResponseEntity<FileSystemResource> downloadKnowledgeFile(@PathVariable Long id) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "select file_name, file_type, file_path from biz_knowledge_file where id=? and deleted=0", id);
        return response(row);
    }

    @GetMapping("/operator-patents/files/{id}/download")
    public ResponseEntity<FileSystemResource> downloadOperatorPatentFile(@PathVariable Long id) {
        Map<String, Object> row = jdbcTemplate.queryForMap(
                "select file_name, file_type, file_path from biz_operator_patent_file where id=? and deleted=0", id);
        return response(row);
    }

    private ResponseEntity<FileSystemResource> response(Map<String, Object> row) {
        Path base = Path.of(uploadDir).toAbsolutePath().normalize();
        Path path = Path.of(String.valueOf(row.get("file_path"))).toAbsolutePath().normalize();
        if (!path.startsWith(base) || !Files.isRegularFile(path)) {
            throw new IllegalArgumentException("文件不存在或路径非法");
        }
        String fileName = String.valueOf(row.get("file_name"));
        String encoded = URLEncoder.encode(fileName, StandardCharsets.UTF_8).replace("+", "%20");
        String fileType = String.valueOf(row.getOrDefault("file_type", MediaType.APPLICATION_OCTET_STREAM_VALUE));
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(fileType);
        } catch (Exception e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encoded)
                .body(new FileSystemResource(path));
    }
}
