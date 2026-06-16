package com.yidong.icoa.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yidong.icoa.dto.ApiResponse;
import com.yidong.icoa.service.AuthService;
import com.yidong.icoa.service.DataScopeService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.Map;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final AuthService authService;
    private final ObjectMapper objectMapper;

    @Value("${icoa.cors.allowed-origins:http://localhost:5173,https://www.9001iso.cn,https://icoa.9001rz.cn}")
    private String allowedOrigins;

    @Value("${icoa.require-https:true}")
    private boolean requireHttps;

    public WebConfig(AuthService authService, ObjectMapper objectMapper) {
        this.authService = authService;
        this.objectMapper = objectMapper;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns(parseAllowedOrigins())
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true);
    }

    private String[] parseAllowedOrigins() {
        return Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new AuthInterceptor()).addPathPatterns("/api/**");
    }

    class AuthInterceptor implements HandlerInterceptor {
        @Override
        public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
            String uri = request.getRequestURI();
            if (isInsecureProxyRequest(request)) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                writeJson(response, ApiResponse.forbidden("HTTPS is required"));
                return false;
            }
            if ("OPTIONS".equalsIgnoreCase(request.getMethod())
                    || uri.startsWith("/api/auth/login")
                    || uri.startsWith("/api/auth/logout")
                    || uri.startsWith("/api/public/weather")) return true;

            String token = request.getHeader("Authorization");
            if (token != null && token.startsWith("Bearer ")) token = token.substring(7);

            Map<String, Object> user = token == null ? null : authService.userByToken(token);
            if (user == null) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                writeJson(response, ApiResponse.unauthorized("该账号已在其他设备登录，当前登录已失效"));
                return false;
            }
            if (!authService.hasPermission(user, request.getMethod(), uri)) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                writeJson(response, ApiResponse.forbidden("无权限访问"));
                return false;
            }
            request.setAttribute(DataScopeService.CURRENT_USER_ATTR, user);
            return true;
        }

        private boolean isInsecureProxyRequest(HttpServletRequest request) {
            String forwardedProto = request.getHeader("X-Forwarded-Proto");
            return requireHttps && forwardedProto != null && !"https".equalsIgnoreCase(forwardedProto);
        }

        private void writeJson(HttpServletResponse response, ApiResponse<?> body) throws Exception {
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write(objectMapper.writeValueAsString(body));
        }
    }
}
