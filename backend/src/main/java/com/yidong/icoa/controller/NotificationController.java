package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.service.NotificationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final DataScopeService dataScopeService;
    private final NotificationService notificationService;

    public NotificationController(DataScopeService dataScopeService, NotificationService notificationService) {
        this.dataScopeService = dataScopeService;
        this.notificationService = notificationService;
    }

    @GetMapping("/unread")
    public ApiResponse<List<Map<String, Object>>> unread(HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null || user.isEmpty()) return ApiResponse.unauthorized("login expired");
        return ApiResponse.ok(notificationService.unreadFor(dataScopeService.currentUserId(user)));
    }

    @PostMapping("/{id}/read")
    public ApiResponse<Object> read(@PathVariable Long id, HttpServletRequest request) {
        Map<String, Object> user = dataScopeService.currentUser(request);
        if (user == null || user.isEmpty()) return ApiResponse.unauthorized("login expired");
        notificationService.markRead(id, dataScopeService.currentUserId(user));
        return ApiResponse.ok(Map.of("read", true));
    }
}
