package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import com.yidong.icoa.util.PasswordUtil;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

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
    public ApiResponse<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        try {
            return ApiResponse.ok(authService.login(body.get("username"), body.get("password")));
        } catch (Exception e) {
            return ApiResponse.fail("用户名或密码错误");
        }
    }

    @PostMapping("/change-password")
    public ApiResponse<?> changePassword(@RequestBody Map<String, String> body,
                                          HttpServletRequest request) {
        String oldPassword = body.get("oldPassword");
        String newPassword = body.get("newPassword");
        if (oldPassword == null || oldPassword.isBlank() || newPassword == null || newPassword.isBlank()) {
            return ApiResponse.fail("新旧密码不能为空");
        }
        if (newPassword.length() < 6) {
            return ApiResponse.fail("新密码长度至少6位");
        }
        Map<String, Object> currentUser = (Map<String, Object>) request.getAttribute(DataScopeService.CURRENT_USER_ATTR);
        if (currentUser == null) {
            return ApiResponse.fail("未登录");
        }
        Long userId = Long.valueOf(String.valueOf(currentUser.get("id")));
        String stored = jdbcTemplate.queryForObject(
            "select password from sys_user where id=?", String.class, userId
        );
        if (!PasswordUtil.matches(oldPassword, stored)) {
            return ApiResponse.fail("原密码错误");
        }
        jdbcTemplate.update("update sys_user set password=? where id=?",
            PasswordUtil.encode(newPassword), userId);
        return ApiResponse.ok(Map.of("message", "密码修改成功"));
    }
}
