package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/excel")
public class ExcelImportController {
    @PostMapping("/import")
    public ApiResponse<Map<String, Object>> importExcel() {
        throw new IllegalArgumentException("旧版 Excel 导入接口已停用，请使用项目台账的“选择本地Excel并同步”功能");
    }
}
