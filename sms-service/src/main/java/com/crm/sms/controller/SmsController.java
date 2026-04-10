package com.crm.sms.controller;

import lombok.Data;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/sms")
@CrossOrigin(origins = "*")
public class SmsController {

    @PostMapping("/send")
    public ResponseEntity<Map<String, Object>> sendSms(@RequestBody SmsRequest req) {
        // Mock SMS sending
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
}