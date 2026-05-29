package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.ProjectExcelSyncService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/excel-staging")
public class ExcelStagingController {
    private final ProjectExcelSyncService syncService;

    public ExcelStagingController(ProjectExcelSyncService syncService) {
        this.syncService = syncService;
    }

    @GetMapping("/files")
    public ApiResponse<List<Map<String, Object>>> files() {
        return ApiResponse.ok(syncService.files());
    }

    @GetMapping("/logs")
    public ApiResponse<List<Map<String, Object>>> logs() {
        return ApiResponse.ok(syncService.logs());
    }

    @PostMapping("/upload")
    public ApiResponse<Map<String, Object>> upload(@RequestParam("file") MultipartFile file) throws Exception {
        return ApiResponse.ok(syncService.upload(file));
    }

    @PostMapping("/sync-latest")
    public ApiResponse<Map<String, Object>> syncLatest() throws Exception {
        return ApiResponse.ok(syncService.syncLatest());
    }

    @PostMapping("/sync/{id}")
    public ApiResponse<Map<String, Object>> sync(@PathVariable Long id) throws Exception {
        return ApiResponse.ok(syncService.syncFile(id));
    }

    @GetMapping("/download/{id}")
    public ResponseEntity<FileSystemResource> download(@PathVariable Long id) {
        ProjectExcelSyncService.StagingFile file = syncService.getFile(id);
        String encodedName = URLEncoder.encode(file.fileName(), StandardCharsets.UTF_8).replace("+", "%20");
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encodedName)
                .body(new FileSystemResource(file.path()));
    }
}
