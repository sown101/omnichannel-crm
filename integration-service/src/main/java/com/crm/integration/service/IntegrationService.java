package com.crm.integration.service;

import com.crm.integration.entity.IntegrationLog;
import com.crm.integration.repository.IntegrationLogRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class IntegrationService {

    private final IntegrationLogRepository logRepo;
    private final WebClient.Builder webClientBuilder;
    private final ObjectMapper objectMapper;

    @Value("${services.conversation-url:http://conversation-service:8083}") 
    private String conversationUrl;

    @Value("${services.customer-url:http://customer-service:8082}")           
    private String customerUrl;

    @Value("${services.facebook-connector-url:http://facebook-connector:8090}")
    private String fbConnectorUrl;

    private static final java.util.regex.Pattern EMAIL_PATTERN =
        java.util.regex.Pattern.compile("[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}");

    private String extractEmail(String text) {
        if (text == null) return null;
        var matcher = EMAIL_PATTERN.matcher(text);
        return matcher.find() ? matcher.group() : null;
    }

    public Map<String, Object> routeIncomingMessage(String channelType, String externalUserId,
                                                     String senderName, String content, String messageType) {
        String traceId = UUID.randomUUID().toString();
        Map<String, Object> payload = Map.of(
            "channelType", channelType,
            "externalUserId", externalUserId,
            "senderName", senderName != null ? senderName : "Guest",
            "content", content,
            "messageType", messageType != null ? messageType : "TEXT"
        );

        IntegrationLog integLog = IntegrationLog.builder()
                .traceId(traceId)
                .channelType(channelType)
                .direction("INBOUND")
                .payload(toJson(payload))
                .status("PROCESSING")
                .build();
        integLog = logRepo.save(integLog);

        try {
            Map result = webClientBuilder.build()
            .post()
            .uri(conversationUrl + "/api/conversations/incoming")
            .bodyValue(payload)
            .retrieve()
            .bodyToMono(Map.class)
            .block();

        integLog.setStatus("SUCCESS");
        logRepo.save(integLog);

        if (!"EMAIL".equals(channelType) && result != null) {
            String foundEmail = extractEmail(content);
            if (foundEmail != null) {
                Object convObj = result.get("customerId");  
                String customerId = null;
                if (result.get("customerId") != null) {
                    customerId = result.get("customerId").toString();
                }

                if (customerId != null) {
                    final String finalCustomerId = customerId;
                    final String finalEmail = foundEmail;
                    final String finalChannelType = channelType;
                    final String finalExternalUserId = externalUserId;
                    final String finalSenderName = senderName;

                    webClientBuilder.build()
                        .get()
                        .uri(customerUrl + "/api/customers/by-email?email=" + finalEmail)
                        .retrieve()
                        .bodyToMono(Map.class)
                        .subscribe(emailCustomer -> {
                            if (emailCustomer != null && emailCustomer.get("id") != null) {
                                String emailCustomerId = emailCustomer.get("id").toString();
                                if (!emailCustomerId.equals(finalCustomerId)) {
                                    webClientBuilder.build()
                                        .post()
                                        .uri(customerUrl + "/api/customers/" + emailCustomerId + "/link-channel")
                                        .bodyValue(Map.of(
                                            "channelType",     finalChannelType,
                                            "externalUserId",  finalExternalUserId,
                                            "externalUsername", finalSenderName
                                        ))
                                        .retrieve()
                                        .bodyToMono(Map.class)
                                        .subscribe(
                                            r -> log.info("Auto-linked {} ({}) to email customer {}",
                                                    finalChannelType, finalExternalUserId, emailCustomerId),
                                            err -> log.warn("Failed to link channel: {}", err.getMessage())
                                        );
                                }
                            }
                        }, err -> log.warn("Could not find customer by email {}: {}", finalEmail, err.getMessage()));
                }
            }
        }

        return Map.of("traceId", traceId, "status", "SUCCESS", "conversation", result != null ? result : Map.of());
        } catch (Exception e) {
            log.error("Integration routing failed: {}", e.getMessage());
            integLog.setStatus("FAILED");
            integLog.setErrorMessage(e.getMessage());
            logRepo.save(integLog);
            return Map.of("traceId", traceId, "status", "FAILED", "error", e.getMessage());
        }
    }

    @KafkaListener(topics = "chatbot.response", groupId = "integration-service")
    public void onChatbotResponse(Map<String, Object> event) {
        try {
            String conversationId = event.get("conversationId").toString();
            String answer         = (String) event.get("answer");

            Map<String, Object> msgReq = Map.of(
                "content",    answer,
                "senderType", "BOT",
                "messageType","TEXT"
            );

            webClientBuilder.build()
                    .post()
                    .uri(conversationUrl + "/api/conversations/" + conversationId + "/messages")
                    .bodyValue(msgReq)
                    .retrieve()
                    .bodyToMono(Map.class)
                    .subscribe(
                        r -> log.info("Bot reply saved for conv {}", conversationId),
                        err -> log.error("Failed to save bot reply: {}", err.getMessage())
                    );

        } catch (Exception e) {
            log.error("Error processing chatbot response: {}", e.getMessage());
        }
    }
    

    public java.util.List<IntegrationLog> getRecentLogs() {
        return logRepo.findTop100ByOrderByCreatedAtDesc();
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "{}";
        }
    }
}