package com.yidong.icoa.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yidong.icoa.dto.ApiResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.servlet.http.HttpServletRequest;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
public class PublicWeatherController {
    private static final String DEFAULT_CITY = "\u897f\u5b89";
    private static final double DEFAULT_LAT = 34.2583D;
    private static final double DEFAULT_LON = 108.9286D;

    private final ObjectMapper objectMapper;

    public PublicWeatherController(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @GetMapping("/weather")
    public ApiResponse<Map<String, Object>> weather(HttpServletRequest request) {
        Map<String, Object> location = resolveLocation(clientIp(request));
        String city = String.valueOf(location.get("city"));
        try {
            Map<String, Object> result = fetchWeather(
                    city,
                    location.get("lat"),
                    location.get("lon"),
                    LocalDate.now()
            );
            return ApiResponse.ok(result);
        } catch (Exception firstError) {
            try {
                return ApiResponse.ok(fetchWeather(DEFAULT_CITY, DEFAULT_LAT, DEFAULT_LON, LocalDate.now()));
            } catch (Exception ignored) {
                Map<String, Object> fallback = new LinkedHashMap<>();
                fallback.put("city", city);
                fallback.put("text", "\u6682\u65e0\u5929\u6c14");
                fallback.put("temperature", "");
                return ApiResponse.ok(fallback);
            }
        }
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) return forwarded.split(",")[0].trim();
        String realIp = request.getHeader("X-Real-IP");
        return realIp == null || realIp.isBlank() ? request.getRemoteAddr() : realIp.trim();
    }

    private Map<String, Object> resolveLocation(String ip) {
        Map<String, Object> fallback = location(DEFAULT_CITY, DEFAULT_LAT, DEFAULT_LON);
        if (ip == null || ip.isBlank() || isPrivateIp(ip)) return fallback;
        try {
            String url = "http://ip-api.com/json/"
                    + URLEncoder.encode(ip, StandardCharsets.UTF_8)
                    + "?fields=status,city,lat,lon&lang=zh-CN";
            Map<String, Object> data = remoteJson(url);
            if (!"success".equals(String.valueOf(data.get("status")))) return fallback;
            return location(
                    String.valueOf(data.getOrDefault("city", DEFAULT_CITY)),
                    data.get("lat"),
                    data.get("lon")
            );
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private boolean isPrivateIp(String ip) {
        return ip.startsWith("127.")
                || ip.startsWith("192.168.")
                || ip.startsWith("10.")
                || ip.startsWith("172.16.")
                || "0:0:0:0:0:0:0:1".equals(ip)
                || "::1".equals(ip);
    }

    private Map<String, Object> location(String city, Object lat, Object lon) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("city", city);
        result.put("lat", lat);
        result.put("lon", lon);
        return result;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fetchWeather(String city, Object lat, Object lon, LocalDate date) throws Exception {
        String url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat
                + "&longitude=" + lon
                + "&start_date=" + date
                + "&end_date=" + date
                + "&daily=weather_code,temperature_2m_max,temperature_2m_min"
                + "&timezone=Asia%2FShanghai";
        Map<String, Object> daily = map(remoteJson(url).get("daily"));
        List<Object> codes = (List<Object>) daily.get("weather_code");
        List<Object> maxTemps = (List<Object>) daily.get("temperature_2m_max");
        List<Object> minTemps = (List<Object>) daily.get("temperature_2m_min");
        Object min = first(minTemps);
        Object max = first(maxTemps);
        if (min == null || max == null) throw new IllegalStateException("temperature unavailable");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("city", city);
        result.put("text", weatherCodeName(first(codes)));
        result.put("temperature", Math.round(number(min)) + "~" + Math.round(number(max)));
        result.put("date", date.toString());
        result.put("source", "ip-api/open-meteo");
        return result;
    }

    private Object first(List<Object> values) {
        return values == null || values.isEmpty() ? null : values.get(0);
    }

    private double number(Object value) {
        return Double.parseDouble(String.valueOf(value));
    }

    private String weatherCodeName(Object value) {
        int code = value == null ? -1 : (int) number(value);
        if (code == 0) return "\u6674";
        if (code == 1 || code == 2) return "\u5c11\u4e91";
        if (code == 3) return "\u591a\u4e91";
        if (code == 45 || code == 48) return "\u96fe";
        if (code >= 51 && code <= 57) return "\u6bdb\u6bdb\u96e8";
        if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "\u96e8";
        if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return "\u96ea";
        if (code >= 95) return "\u96f7\u96e8";
        return "\u591a\u4e91";
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> map(Object value) {
        return value instanceof Map<?, ?> source ? (Map<String, Object>) source : Map.of();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> remoteJson(String urlValue) throws Exception {
        Exception lastError = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(urlValue).openConnection();
                connection.setConnectTimeout(6000);
                connection.setReadTimeout(6000);
                connection.setRequestProperty("User-Agent", "icoa-weather/1.0");
                int status = connection.getResponseCode();
                if (status < 200 || status >= 300) throw new IllegalStateException("HTTP " + status);
                try (var input = connection.getInputStream()) {
                    return objectMapper.readValue(input, Map.class);
                }
            } catch (Exception error) {
                lastError = error;
            } finally {
                if (connection != null) connection.disconnect();
            }
        }
        throw lastError == null ? new IllegalStateException("weather unavailable") : lastError;
    }
}
