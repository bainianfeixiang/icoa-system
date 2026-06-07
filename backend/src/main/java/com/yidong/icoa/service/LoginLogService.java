package com.yidong.icoa.service;

import org.lionsoul.ip2region.service.Config;
import org.lionsoul.ip2region.service.Ip2Region;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.annotation.PostConstruct;
import javax.annotation.PreDestroy;
import javax.servlet.http.HttpServletRequest;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class LoginLogService {
    private static final String UNKNOWN = "\u672a\u77e5";
    private static final String PRIVATE_NETWORK = "\u5185\u7f51\u5730\u5740";
    private static final String PUBLIC_NETWORK = "\u516c\u7f51\u5730\u5740";
    private static final String MOBILE = "\u79fb\u52a8\u7aef";
    private static final String OTHER = "\u5176\u4ed6";

    private final JdbcTemplate jdbcTemplate;
    private Ip2Region ip2Region;

    public LoginLogService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @PostConstruct
    public void initIpRegion() {
        try {
            Config v4Config = Config.custom()
                    .setCachePolicy(Config.BufferCache)
                    .setXdbInputStream(resourceStream("ip2region_v4.xdb"))
                    .asV4();
            Config v6Config = Config.custom()
                    .setCachePolicy(Config.BufferCache)
                    .setXdbInputStream(resourceStream("ip2region_v6.xdb"))
                    .asV6();
            ip2Region = Ip2Region.create(v4Config, v6Config);
        } catch (Exception ignored) {
            ip2Region = null;
        }
    }

    @PreDestroy
    public void closeIpRegion() {
        if (ip2Region != null) {
            try {
                ip2Region.close();
            } catch (Exception ignored) {
            }
        }
    }

    public void record(String username,
                       Map<String, Object> user,
                       String status,
                       String failReason,
                       HttpServletRequest request) {
        try {
            ensureTable();
            String userAgent = header(request, "User-Agent");
            String ip = clientIp(request);
            jdbcTemplate.update("""
                    insert into sys_login_log(
                      user_id, username, real_name, role_code, login_ip, login_location,
                      login_time, login_status, fail_reason, device_type, browser, user_agent
                    ) values(?,?,?,?,?,?,now(),?,?,?,?,?)
                    """,
                    value(user, "id"),
                    username == null ? "" : username,
                    stringValue(user, "real_name"),
                    stringValue(user, "role_code"),
                    ip,
                    location(ip),
                    status,
                    failReason == null ? "" : failReason,
                    deviceType(userAgent),
                    browser(userAgent),
                    userAgent
            );
        } catch (Exception ignored) {
            // Login logging should never block the login flow.
        }
    }

    private InputStream resourceStream(String path) throws Exception {
        return new ClassPathResource(path).getInputStream();
    }

    private void ensureTable() {
        jdbcTemplate.execute("""
                create table if not exists sys_login_log (
                  id bigint primary key auto_increment,
                  user_id bigint default null,
                  username varchar(64) default null,
                  real_name varchar(64) default null,
                  role_code varchar(64) default null,
                  login_ip varchar(64) not null,
                  login_location varchar(200) default null,
                  login_time datetime not null default current_timestamp,
                  login_status varchar(16) not null,
                  fail_reason varchar(200) default null,
                  device_type varchar(32) default null,
                  browser varchar(100) default null,
                  user_agent varchar(500) default null,
                  index idx_login_time (login_time),
                  index idx_login_user (username),
                  index idx_login_ip (login_ip),
                  index idx_login_status (login_status)
                ) engine=InnoDB default charset=utf8mb4
                """);
    }

    private String clientIp(HttpServletRequest request) {
        String[] names = {"X-Forwarded-For", "X-Real-IP", "CF-Connecting-IP"};
        for (String name : names) {
            String raw = header(request, name);
            if (!raw.isBlank()) {
                for (String part : raw.split(",")) {
                    String ip = part.trim();
                    if (!ip.isBlank() && !"unknown".equalsIgnoreCase(ip)) {
                        return ip;
                    }
                }
            }
        }
        String remote = request == null ? "" : request.getRemoteAddr();
        return remote == null || remote.isBlank() ? UNKNOWN : remote;
    }

    private String location(String ip) {
        if (ip == null || ip.isBlank() || UNKNOWN.equals(ip)) return UNKNOWN;
        if (isPrivateIp(ip)) return PRIVATE_NETWORK;
        if (ip2Region == null) return PUBLIC_NETWORK;
        try {
            String region = ip2Region.search(ip);
            String formatted = formatRegion(region);
            return formatted.isBlank() ? PUBLIC_NETWORK : formatted;
        } catch (Exception ignored) {
            return PUBLIC_NETWORK;
        }
    }

    private boolean isPrivateIp(String ip) {
        String lower = ip.toLowerCase();
        return ip.equals("127.0.0.1")
                || ip.equals("::1")
                || ip.startsWith("10.")
                || ip.startsWith("192.168.")
                || ip.matches("^172\\.(1[6-9]|2\\d|3[0-1])\\..*")
                || lower.startsWith("fc")
                || lower.startsWith("fd")
                || lower.startsWith("fe80:");
    }

    private String formatRegion(String region) {
        if (region == null || region.isBlank()) return "";
        String[] parts = region.split("\\|", -1);
        List<String> labels = new ArrayList<>();
        addRegionPart(labels, parts, 0);
        addRegionPart(labels, parts, 1);
        addRegionPart(labels, parts, 2);
        addRegionPart(labels, parts, 3);
        return String.join(" ", labels);
    }

    private void addRegionPart(List<String> labels, String[] parts, int index) {
        if (index >= parts.length) return;
        String value = parts[index] == null ? "" : parts[index].trim();
        if (value.isBlank() || "0".equals(value) || "null".equalsIgnoreCase(value)) return;
        if (!labels.contains(value)) {
            labels.add(value);
        }
    }

    private String deviceType(String userAgent) {
        String ua = userAgent == null ? "" : userAgent.toLowerCase();
        return ua.contains("mobile") || ua.contains("android") || ua.contains("iphone") ? MOBILE : "PC";
    }

    private String browser(String userAgent) {
        String ua = userAgent == null ? "" : userAgent;
        if (ua.contains("Edg/")) return "Edge";
        if (ua.contains("Chrome/")) return "Chrome";
        if (ua.contains("Firefox/")) return "Firefox";
        if (ua.contains("Safari/") && !ua.contains("Chrome/")) return "Safari";
        if (ua.isBlank()) return UNKNOWN;
        return OTHER;
    }

    private String header(HttpServletRequest request, String name) {
        String value = request == null ? "" : request.getHeader(name);
        return value == null ? "" : value.trim();
    }

    private Object value(Map<String, Object> user, String key) {
        return user == null ? null : user.get(key);
    }

    private String stringValue(Map<String, Object> user, String key) {
        Object value = value(user, key);
        return value == null ? "" : String.valueOf(value);
    }
}
