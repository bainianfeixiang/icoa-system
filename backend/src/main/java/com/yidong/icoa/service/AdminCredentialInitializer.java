package com.yidong.icoa.service;

import com.yidong.icoa.util.PasswordUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class AdminCredentialInitializer implements ApplicationRunner {
    private final JdbcTemplate jdbcTemplate;
    private final String adminPassword;

    public AdminCredentialInitializer(JdbcTemplate jdbcTemplate,
                                      @Value("${ICOA_ADMIN_PASSWORD:}") String adminPassword) {
        this.jdbcTemplate = jdbcTemplate;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (adminPassword == null || adminPassword.isBlank()) {
            return;
        }
        jdbcTemplate.update(
                "update sys_user set password=? where username='admin'",
                PasswordUtil.encode(adminPassword)
        );
    }
}
