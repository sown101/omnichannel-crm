package com.crm.integration.controller;

import com.crm.integration.entity.IntegrationLog;
import com.crm.integration.service.IntegrationService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class IntegrationController {

    private final IntegrationService integrationService;

    private final com.crm.integration.repository.IntegrationLogRepository logRepo; 
    private final org.springframework.web.reactive.function.client.WebClient.Builder webClientBuilder;

    @org.springframework.beans.factory.annotation.Value("${services.facebook-connector-url:http://facebook-connector:8090}")
    private String fbConnectorUrl;

    // Real integration endpoint
    @PostMapping("/api/integrations/route")
    public ResponseEntity<Map<String, Object>> routeMessage(@RequestBody RouteRequest req) {
        return ResponseEntity.ok(integrationService.routeIncomingMessage(
            req.getChannelType(), req.getExternalUserId(),
            req.getSenderName(), req.getContent(), req.getMessageType()
        ));
    }

    @GetMapping("/api/integrations/logs")
    public ResponseEntity<List<IntegrationLog>> getLogs() {
        return ResponseEntity.ok(integrationService.getRecentLogs());
    }

    // === MOCK ENDPOINTS ===

    @PostMapping("/mock/facebook/webhook")
    public ResponseEntity<Map<String, Object>> facebookWebhook(@RequestBody Map<String, Object> payload) {
        String senderId = payload.getOrDefault("senderId", "fb_" + System.currentTimeMillis()).toString();
        String message = payload.getOrDefault("message", "Hello from Facebook").toString();
        String senderName = payload.getOrDefault("senderName", "Facebook User").toString();
        return ResponseEntity.ok(integrationService.routeIncomingMessage(
            "FACEBOOK", senderId, senderName, message, "TEXT"));
    }

    @PostMapping("/mock/zalo/webhook")
    public ResponseEntity<Map<String, Object>> zaloWebhook(@RequestBody Map<String, Object> payload) {
        String senderId = payload.getOrDefault("senderId", "zl_" + System.currentTimeMillis()).toString();
        String message = payload.getOrDefault("message", "Hello from Zalo").toString();
        String senderName = payload.getOrDefault("senderName", "Zalo User").toString();
        return ResponseEntity.ok(integrationService.routeIncomingMessage(
            "ZALO", senderId, senderName, message, "TEXT"));
    }

    @PostMapping("/mock/webchat/message")
    public ResponseEntity<Map<String, Object>> webchatMessage(@RequestBody Map<String, Object> payload) {
        String sessionId = payload.getOrDefault("sessionId", "wc_" + System.currentTimeMillis()).toString();
        String message = payload.getOrDefault("message", "Hello").toString();
        String senderName = payload.getOrDefault("senderName", "Web Visitor").toString();
        return ResponseEntity.ok(integrationService.routeIncomingMessage(
            "WEBCHAT", sessionId, senderName, message, "TEXT"));
    }

    @GetMapping("/api/integrations/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Integration Service (ESB) is running");
    }

    @Data
    public static class RouteRequest {
        private String channelType;
        private String externalUserId;
        private String senderName;
        private String content;
        private String messageType;
    }

    @PostMapping("/api/integrations/outbound")
    public ResponseEntity<?> sendOutbound(@RequestBody Map<String, Object> req) {
        String channelType    = (String) req.get("channelType");
        String externalUserId = (String) req.get("externalUserId");
        String content        = (String) req.get("content");

        // Ghi log outbound
        IntegrationLog log2 = IntegrationLog.builder()
                .traceId(UUID.randomUUID().toString())
                .channelType(channelType)
                .direction("OUTBOUND")
                .payload(content)
                .status("PROCESSING")
                .build();
        logRepo.save(log2);

        // Gửi trực tiếp về kênh — KHÔNG tạo conversation mới
        try {
            switch (channelType) {
                case "FACEBOOK" -> webClientBuilder.build().post()
                        .uri(fbConnectorUrl + "/mock/facebook/send")
                        .bodyValue(Map.of("recipientId", externalUserId, "message", content))
                        .retrieve().bodyToMono(String.class).block();
                case "EMAIL" -> webClientBuilder.build().post()
                        .uri("http://email-service:8089/api/email/send")
                        .bodyValue(Map.of("to", externalUserId, "subject", "Thông báo từ OmniCRM", "body", content))
                        .retrieve().bodyToMono(String.class).block();
                default -> log.info("Outbound channel {} not supported", channelType);
            }
            log2.setStatus("SUCCESS");
        } catch (Exception e) {
            log2.setStatus("FAILED");
            log2.setErrorMessage(e.getMessage());
        }
        logRepo.save(log2);
        return ResponseEntity.ok(Map.of("status", log2.getStatus()));
    }
}