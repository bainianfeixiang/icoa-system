package com.yidong.icoa.config;

import com.yidong.icoa.dto.ApiResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(IllegalArgumentException.class)
    public ApiResponse<Object> handleBadRequest(IllegalArgumentException ex) {
        return ApiResponse.badRequest(ex.getMessage());
    }

    @ExceptionHandler(DataAccessException.class)
    public ApiResponse<Object> handleDataAccess(DataAccessException ex) {
        log.error("Database operation failed", ex);
        return ApiResponse.fail(messageOrDefault(ex, "数据库操作失败，请检查表结构或数据内容"));
    }

    @ExceptionHandler(Exception.class)
    public ApiResponse<Object> handleException(Exception ex) {
        log.error("API request failed", ex);
        return ApiResponse.fail(messageOrDefault(ex, "服务器处理失败"));
    }

    private String messageOrDefault(Exception ex, String fallback) {
        String message = ex.getMessage();
        if (message == null || message.isBlank()) return fallback;
        return message.length() > 500 ? message.substring(0, 500) : message;
    }
}
