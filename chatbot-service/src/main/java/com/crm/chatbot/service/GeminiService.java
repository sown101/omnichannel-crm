package com.crm.chatbot.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.*;

@Service
@Slf4j
public class GeminiService {

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:}")
    private String apiUrl;

    @Value("${gemini.api.enabled:false}")
    private boolean enabled;

    @Value("${gemini.system-prompt:Bạn là trợ lý CSKH chuyên nghiệp. Trả lời bằng tiếng Việt.}")
    private String systemPrompt;

    private final WebClient webClient = WebClient.builder().build();

    public String ask(String userMessage, List<Map<String, String>> history) {
        if (!enabled || apiKey == null || apiKey.isBlank()) {
            return null; // Gemini chưa được cấu hình
        }

        try {
            // Build conversation history cho Gemini
            List<Map<String, Object>> contents = new ArrayList<>();

            // System prompt
            contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", systemPrompt))
            ));
            contents.add(Map.of(
                "role", "model",
                "parts", List.of(Map.of("text", "Tôi hiểu. Tôi sẽ hỗ trợ khách hàng chuyên nghiệp."))
            ));

            // Lịch sử hội thoại (tối đa 10 tin gần nhất)
            int start = Math.max(0, history.size() - 10);
            for (int i = start; i < history.size(); i++) {
                Map<String, String> h = history.get(i);
                String role = "CUSTOMER".equals(h.get("senderType")) ? "user" : "model";
                contents.add(Map.of(
                    "role", role,
                    "parts", List.of(Map.of("text", h.get("content")))
                ));
            }

            // Câu hỏi hiện tại
            contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", userMessage))
            ));

            Map<String, Object> requestBody = Map.of(
                "contents", contents,
                "generationConfig", Map.of(
                    "temperature", 0.7,
                    "maxOutputTokens", 500,
                    "topP", 0.8
                )
            );

            Map response = webClient.post()
                    .uri(apiUrl + "?key=" + apiKey)
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (response == null) return null;

            List candidates = (List) response.get("candidates");
            if (candidates == null || candidates.isEmpty()) return null;

            Map candidate = (Map) candidates.get(0);
            Map content = (Map) candidate.get("content");
            List parts = (List) content.get("parts");
            Map part = (Map) parts.get(0);
            return (String) part.get("text");

        } catch (Exception e) {
            log.error("Gemini API error: {}", e.getMessage());
            return null;
        }
    }
}