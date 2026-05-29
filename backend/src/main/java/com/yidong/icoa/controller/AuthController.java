package com.yidong.icoa.controller;

import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@RequestBody Map<String, String> body) {
        try {
            return ApiResponse.ok(authService.login(body.get("username"), body.get("password")));
        } catch (Exception e) {
            return ApiResponse.fail("用户名或密码错误");
        }
    }
}
