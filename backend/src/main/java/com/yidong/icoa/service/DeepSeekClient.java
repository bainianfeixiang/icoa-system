package com.yidong.icoa.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class DeepSeekClient {
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${icoa.ai.deepseek.base-url:https://api.deepseek.com}")
    private String baseUrl;

    @Value("${icoa.ai.deepseek.model:deepseek-v4-flash}")
    private String model;

    @Value("${icoa.ai.deepseek.api-key:}")
    private String apiKey;

    @Value("${icoa.ai.deepseek.timeout-seconds:30}")
    private int timeoutSeconds;

    @Value("${icoa.ai.deepseek.temperature:0.2}")
    private double temperature;

    @Value("${icoa.ai.deepseek.max-tokens:800}")
    private int maxTokens;

    public DeepSeekClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean isEnabled(String provider) {
        return "deepseek".equalsIgnoreCase(provider) && apiKey != null && !apiKey.isBlank();
    }

    public String chatCompletion(String systemPrompt, String userMessage) throws IOException, InterruptedException {
        return chatCompletion(systemPrompt, List.of(Map.of("role", "user", "content", userMessage)));
    }

    public String chatCompletion(String systemPrompt, List<Map<String, String>> conversationMessages) throws IOException, InterruptedException {
        return chatCompletionResult(systemPrompt, conversationMessages, false, false, null).content();
    }

    public CompletionResult jsonCompletion(String systemPrompt, String userMessage, int requestedMaxTokens)
            throws IOException, InterruptedException {
        return chatCompletionResult(systemPrompt,
                List.of(Map.of("role", "user", "content", userMessage)),
                true, false, requestedMaxTokens);
    }

    private CompletionResult chatCompletionResult(String systemPrompt,
                                                   List<Map<String, String>> conversationMessages,
                                                   boolean jsonOutput,
                                                   boolean thinkingEnabled,
                                                   Integer requestedMaxTokens)
            throws IOException, InterruptedException {
        List<Map<String, String>> messages = new java.util.ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemPrompt));
        if (conversationMessages != null) {
            for (Map<String, String> message : conversationMessages) {
                String role = message == null ? "" : String.valueOf(message.getOrDefault("role", "")).trim();
                String content = message == null ? "" : String.valueOf(message.getOrDefault("content", "")).trim();
                if (("user".equals(role) || "assistant".equals(role)) && !content.isBlank()) {
                    messages.add(Map.of("role", role, "content", content));
                }
            }
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("stream", false);
        payload.put("temperature", temperature);
        payload.put("max_tokens", requestedMaxTokens == null ? maxTokens : Math.max(200, requestedMaxTokens));
        payload.put("messages", messages);
        if (jsonOutput) {
            payload.put("response_format", Map.of("type", "json_object"));
        }
        payload.put("thinking", Map.of("type", thinkingEnabled ? "enabled" : "disabled"));

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(trimTrailingSlash(baseUrl) + "/chat/completions"))
                .timeout(Duration.ofSeconds(Math.max(5, timeoutSeconds)))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IOException("DeepSeek API returned status " + response.statusCode());
        }

        JsonNode root = objectMapper.readTree(response.body());
        JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
        if (contentNode.isMissingNode() || contentNode.isNull()) {
            return new CompletionResult("", model, 0, 0, 0);
        }
        JsonNode usage = root.path("usage");
        return new CompletionResult(
                contentNode.asText(""),
                root.path("model").asText(model),
                usage.path("prompt_tokens").asInt(0),
                usage.path("completion_tokens").asInt(0),
                usage.path("total_tokens").asInt(0));
    }

    public String modelName() {
        return model;
    }

    private String trimTrailingSlash(String value) {
        if (value == null || value.isBlank()) {
            return "https://api.deepseek.com";
        }
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    public record CompletionResult(String content, String model, int promptTokens,
                                   int completionTokens, int totalTokens) {
    }
}
