package com.crm.zalo.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.Map;

@RestController
@CrossOrigin(origins = "*")
public class ZaloController {

    private final WebClient webClient;

    @Value("${INTEGRATION_SERVICE_URL:http://localhost:8088}")
    private String integrationUrl;

    public ZaloController(WebClient.Builder builder) {
        this.webClient = builder.build();
    }

    @PostMapping("/mock/zalo/webhook")
    public ResponseEntity<Map<String, Object>> webhook(@RequestBody Map<String, Object> payload) {
        String senderId = payload.getOrDefault("senderId", "zl_" + System.currentTimeMillis()).toString();
        String message = payload.getOrDefault("message", "Hello from Zalo").toString();
        String name = payload.getOrDefault("senderName", "Zalo User").toString();

        try {
            Map result = webClient.post()
                    .uri(integrationUrl + "/api/integrations/route")
                    .bodyValue(Map.of("channelType","ZALO","externalUserId",senderId,"senderName",name,"content",message,"messageType","TEXT"))
                    .retrieve().bodyToMono(Map.class).block();
            return ResponseEntity.ok(Map.of("status", "OK", "data", result != null ? result : Map.of()));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("status", "MOCK_OK", "note", "Mock Zalo webhook processed"));
        }
    }

    @PostMapping("/mock/zalo/send")
    public ResponseEntity<Map<String, Object>> sendMessage(@RequestBody Map<String, Object> payload) {
        return ResponseEntity.ok(Map.of("status", "MOCK_SENT", "messageId", "zalo_msg_" + System.currentTimeMillis()));
    }

    @GetMapping("/mock/zalo/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Zalo Connector (Mock) is running");
    }
}