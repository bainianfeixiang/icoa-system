package com.yidong.icoa.service;

import com.yidong.icoa.util.PasswordUtil;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class PasswordMigrationRunner implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    public PasswordMigrationRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        List<Map<String, Object>> users = jdbcTemplate.queryForList(
                "SELECT id, password FROM sys_user"
        );
        int migrated = 0;
        for (Map<String, Object> user : users) {
            String stored = String.valueOf(user.get("password"));
            if (!PasswordUtil.isHashed(stored)) {
                String hash = PasswordUtil.encode(stored);
                jdbcTemplate.update(
                        "UPDATE sys_user SET password = ? WHERE id = ?",
                        hash, user.get("id")
                );
                migrated++;
            }
        }
        if (migrated > 0) {
            System.out.println("[PasswordMigration] Migrated " + migrated
                    + " plain-text password(s) to BCrypt.");
        }
    }
}
