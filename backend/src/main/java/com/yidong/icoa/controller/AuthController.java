package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final JdbcTemplate jdbcTemplate;

    public AuthController(AuthService authService, JdbcTemplate jdbcTemplate) {
        this.authService = authService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@RequestBody Map<String, String> body,
                                                  HttpServletRequest request) {
        try {
            return ApiResponse.ok(authService.login(body.get("username"), body.get("password"), request));
        } catch (Exception e) {
            return ApiResponse.unauthorized(e.getMessage());
        }
    }

    @PostMapping("/change-password")
    @SuppressWarnings("unchecked")
    public ApiResponse<?> changePassword(@RequestBody Map<String, String> body,
                                          HttpServletRequest request) {
        String oldPassword = body.get("oldPassword");
        String newPassword = body.get("newPassword");
        if (oldPassword == null || oldPassword.isBlank() || newPassword == null || newPassword.isBlank()) {
            return ApiResponse.badRequest("新旧密码不能为空");
        }
        if (authService.isBlockedPassword(newPassword)) {
            return ApiResponse.badRequest("密码过弱，请使用至少8位且不在常见弱口令列表中的密码");
        }
        Map<String, Object> currentUser = (Map<String, Object>) request.getAttribute(DataScopeService.CURRENT_USER_ATTR);
        if (currentUser == null) {
            return ApiResponse.unauthorized("未登录");
        }
        Long userId = Long.valueOf(String.valueOf(currentUser.get("id")));
        String stored = jdbcTemplate.queryForObject(
            "select password from sys_user where id=?", String.class, userId
        );
        if (!PasswordUtil.matches(oldPassword, stored)) {
            return ApiResponse.unauthorized("原密码错误");
        }
        jdbcTemplate.update("update sys_user set password=? where id=?",
            PasswordUtil.encode(newPassword), userId);
        return ApiResponse.ok(Map.of("message", "密码修改成功"));
    }

    @PostMapping("/logout")
    public ApiResponse<Map<String, Object>> logout(HttpServletRequest request) {
        String token = request.getHeader("Authorization");
        if (token != null && token.startsWith("Bearer ")) {
            authService.logout(token.substring(7));
        }
        return ApiResponse.ok(Map.of("message", "退出成功"));
    }
}
