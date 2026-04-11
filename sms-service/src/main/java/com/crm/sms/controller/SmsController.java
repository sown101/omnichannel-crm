package com.crm.sms.controller;

import lombok.Data;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.reactive.function.client.WebClient;

@RestController
@RequestMapping("/api/sms")
@CrossOrigin(origins = "*")
public class SmsController {

    private final WebClient webClient;

    public SmsController(WebClient.Builder webClientBuilder) {
        this.webClient = webClientBuilder.build();
    }

    @PostMapping("/send")
    public ResponseEntity<Map<String, Object>> sendSms(@RequestBody SmsRequest req) {

        String mockMessageId = "SMS_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        return ResponseEntity.ok(Map.of(
            "messageId", mockMessageId,
            "to", req.getPhone(),
            "content", req.getContent(),
            "status", "SENT",
            "provider", "MOCK_SMS_GATEWAY"
        ));
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("SMS Service (Mock) is running");
    }

    @Data
    public static class SmsRequest {
        private String phone;
        private String content;
    }

    @PostMapping("/receive")
    public ResponseEntity<?> receive(@RequestBody Map<String, Object> req) {

        webClient.post()
            .uri("http://integration-service:8088/api/integrations/route")
            .bodyValue(Map.of(
                "channelType",    "SMS",
                "externalUserId", req.get("from"),
                "senderName",     req.getOrDefault("senderName", "SMS User"),
                "content",        req.getOrDefault("body", ""),
                "messageType",    "TEXT"
            ))
            .retrieve()
            .toBodilessEntity()
            .subscribe(); 

        return ResponseEntity.ok(Map.of("status", "RECEIVED"));
    }
}