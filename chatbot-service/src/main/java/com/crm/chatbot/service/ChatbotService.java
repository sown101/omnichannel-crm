package com.crm.chatbot.service;

import com.crm.chatbot.entity.ChatbotLog;
import com.crm.chatbot.entity.FaqEntry;
import com.crm.chatbot.repository.ChatbotLogRepository;
import com.crm.chatbot.repository.FaqEntryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;

@Service
@RequiredArgsConstructor
@Slf4j
public class ChatbotService {

    private final FaqEntryRepository faqEntryRepository;
    private final ChatbotLogRepository chatbotLogRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final GeminiService geminiService;

    public record ChatbotResponse(
        String answer,
        String intent,
        double confidence,
        boolean handled
    ) {}

    public ChatbotResponse processMessage(String question, UUID conversationId) {
        String normalizedQuestion = normalize(question);
        List<FaqEntry> faqs = faqEntryRepository.findByIsActiveTrue();

        FaqEntry bestMatch = null;
        double bestScore = 0.0;

        for (FaqEntry faq : faqs) {
            double score = matchScore(normalizedQuestion, faq.getQuestionPattern());
            if (score > bestScore) {
                bestScore = score;
                bestMatch = faq;
            }
        }

        ChatbotResponse response = null;

        // Bước 1: Thử FAQ trước (nhanh, không tốn API call)
        // Điều chỉnh lại logic lấy match >= 0.6 theo hướng dẫn của bạn
        if (bestMatch != null && bestScore >= 0.6) {
            response = new ChatbotResponse(
                bestMatch.getAnswerTemplate(),
                bestMatch.getIntent(),
                bestScore,
                true
            );
            log.info("FAQ matched for: {}", question);
        }

        // Bước 2: Gọi Gemini nếu FAQ không khớp (response vẫn null)
        if (response == null) {
            try {
                // Lấy lịch sử hội thoại để làm context
                List<Map<String, String>> history = getConversationHistory(conversationId);
                String geminiAnswer = geminiService.ask(question, history);
                
                if (geminiAnswer != null && !geminiAnswer.isBlank()) {
                    log.info("Gemini answered for: {}", question);
                    response = new ChatbotResponse(
                            geminiAnswer,
                            "AI_GENERATED",
                            0.9,
                            true
                    );
                }
            } catch (Exception e) {
                log.warn("Gemini fallback failed: {}", e.getMessage());
            }
        }

        // Bước 3: Không ai trả lời được → chuyển cho agent con người
        if (response == null) {
            response = new ChatbotResponse(
                "Xin lỗi, tôi chưa hiểu yêu cầu của bạn. Để được hỗ trợ tốt hơn, tôi sẽ chuyển bạn đến nhân viên tư vấn ngay.",
                "UNKNOWN",
                0.0,
                false
            );
        }

        // Lưu Log vào DB
        ChatbotLog dbLog = ChatbotLog.builder()
                .conversationId(conversationId)
                .intent(response.intent())
                .question(question)
                .answer(response.answer())
                .confidenceScore(BigDecimal.valueOf(response.confidence()))
                .handled(response.handled())
                .build();
        chatbotLogRepository.save(dbLog);

        return response;
    }

    // Thêm hàm lấy lịch sử hội thoại theo UUID
    @Value("${services.conversation-url:http://conversation-service:8083}")
    private String conversationUrl;

    private final org.springframework.web.reactive.function.client.WebClient.Builder webClientBuilder;

    private List<Map<String, String>> getConversationHistory(UUID conversationId) {
        if (conversationId == null) return List.of();
        try {
            List messages = webClientBuilder.build().get()
                    .uri(conversationUrl + "/api/conversations/" + conversationId + "/messages")
                    .retrieve()
                    .bodyToMono(List.class)
                    .block();
            if (messages == null) return List.of();

            return ((List<Map<String, Object>>) messages).stream()
                    .map(m -> Map.of(
                        "senderType", String.valueOf(m.getOrDefault("senderType", "CUSTOMER")),
                        "content",    String.valueOf(m.getOrDefault("content", ""))
                    ))
                    .collect(java.util.stream.Collectors.toList());
        } catch (Exception e) {
            log.warn("Could not load conversation history: {}", e.getMessage());
            return List.of();
        }
    }

    private String normalize(String text) {
        return text.toLowerCase()
                .replaceAll("[àáạảãâầấậẩẫăằắặẳẵ]", "a")
                .replaceAll("[èéẹẻẽêềếệểễ]", "e")
                .replaceAll("[ìíịỉĩ]", "i")
                .replaceAll("[òóọỏõôồốộổỗơờớợởỡ]", "o")
                .replaceAll("[ùúụủũưừứựửữ]", "u")
                .replaceAll("[ỳýỵỷỹ]", "y")
                .replaceAll("[đ]", "d")
                .trim();
    }

    private double matchScore(String text, String patterns) {
        String[] patternList = patterns.split("\\|");
        double maxScore = 0.0;
        for (String pattern : patternList) {
            String normalizedPattern = normalize(pattern.trim());
            if (text.contains(normalizedPattern)) {
                double score = (double) normalizedPattern.length() / text.length();
                maxScore = Math.max(maxScore, Math.min(1.0, score + 0.5));
            }
        }
        return maxScore;
    }

    @KafkaListener(topics = "message.incoming", groupId = "chatbot-service")
    public void onIncomingMessage(Map<String, Object> event) {
        try {
            // 1. Trích xuất đầy đủ thông tin từ bản tin đến
            String content = (String) event.get("content");
            String conversationIdStr = event.get("conversationId").toString();
            UUID conversationId = UUID.fromString(conversationIdStr);
            
            // Lấy thêm metadata để trả lại cho Integration Service
            String channelType = (String) event.get("channelType");
            String externalUserId = (String) event.get("externalUserId");

            // 2. Xử lý logic tìm câu trả lời
            ChatbotResponse botResponse = processMessage(content, conversationId);

            // 3. Đóng gói đầy đủ thông tin vào bản tin gửi đi
            if (botResponse.handled()) {
                Map<String, Object> responsePayload = new HashMap<>();
                responsePayload.put("conversationId", conversationId);
                responsePayload.put("answer", botResponse.answer());
                responsePayload.put("intent", botResponse.intent());
                responsePayload.put("confidence", botResponse.confidence());
                
                // QUAN TRỌNG: Gửi kèm Metadata để Integration Service biết đường gửi về Facebook
                responsePayload.put("channelType", channelType);
                responsePayload.put("externalUserId", externalUserId);

                kafkaTemplate.send("chatbot.response", conversationIdStr, responsePayload);
            }
        } catch (Exception e) {
            log.error("Error processing chatbot event: {}", e.getMessage());
        }
    }

    public List<FaqEntry> getAllFaqs() {
        return faqEntryRepository.findAll();
    }

    public FaqEntry createFaq(FaqEntry faq) {
        return faqEntryRepository.save(faq);
    }

    public void deleteFaq(UUID id) {
        faqEntryRepository.deleteById(id);
    }
}