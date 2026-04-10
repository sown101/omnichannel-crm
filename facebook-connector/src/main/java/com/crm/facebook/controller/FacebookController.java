package com.crm.facebook.controller;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;
import java.util.*;

@RestController
@Slf4j
public class FacebookController {

    @Value("${facebook.page.access-token}")
    private String pageAccessToken;

    @Value("${facebook.verify-token}")
    private String verifyToken;

    private final RestTemplate restTemplate = new RestTemplate();
    private static final String INTEGRATION_URL = 
        "http://integration-service:8088/api/integrations/route";
    private static final String FB_API_URL = 
        "https://graph.facebook.com/v18.0/me/messages";

    // Facebook gọi vào đây để xác minh webhook
    @GetMapping("/mock/facebook/webhook")
    public ResponseEntity<String> verifyWebhook(
            @RequestParam("hub.mode") String mode,
            @RequestParam("hub.verify_token") String token,
            @RequestParam("hub.challenge") String challenge) {

        if ("subscribe".equals(mode) && verifyToken.equals(token)) {
            log.info("Facebook webhook verified!");
            return ResponseEntity.ok(challenge);
        }
        return ResponseEntity.status(403).body("Forbidden");
    }

    // Facebook gửi tin nhắn vào đây (real webhook)
    @PostMapping("/mock/facebook/webhook")
    public ResponseEntity<String> receiveMessage(@RequestBody Map<String, Object> body) {
        log.info("Facebook webhook received: {}", body);

        try {
            List<Map<String, Object>> entries = 
                (List<Map<String, Object>>) body.get("entry");
            if (entries == null) return ResponseEntity.ok("OK");

            for (Map<String, Object> entry : entries) {
                List<Map<String, Object>> messaging = 
                    (List<Map<String, Object>>) entry.get("messaging");
                if (messaging == null) continue;

                for (Map<String, Object> event : messaging) {
                    Map<String, Object> sender = 
                        (Map<String, Object>) event.get("sender");
                    Map<String, Object> messageObj = 
                        (Map<String, Object>) event.get("message");

                    if (sender == null || messageObj == null) continue;

                    // Bỏ qua echo message
                    if (Boolean.TRUE.equals(messageObj.get("is_echo"))) continue;

                    String senderId = (String) sender.get("id");
                    String text = (String) messageObj.get("text");
                    if (text == null || text.isBlank()) continue;

                    log.info("FB message from {}: {}", senderId, text);

                    // Lấy tên người dùng từ Facebook
                    String senderName = getFacebookUserName(senderId);

                    // Chuyển sang Integration Service
                    Map<String, Object> payload = new HashMap<>();
                    payload.put("channelType", "FACEBOOK");
                    payload.put("externalUserId", senderId); // Đổi từ senderId thành externalUserId
                    payload.put("senderName", senderName);
                    payload.put("content", text);           // Đổi từ message thành content
                    payload.put("messageType", "TEXT");      // Thêm trường này để đủ bộ tham số

                    HttpHeaders headers = new HttpHeaders();
                    headers.setContentType(MediaType.APPLICATION_JSON);
                    restTemplate.postForObject(
                        INTEGRATION_URL,
                        new HttpEntity<>(payload, headers),
                        String.class
                    );
                }
            }
        } catch (Exception e) {
            log.error("Error processing Facebook webhook: {}", e.getMessage());
        }

        return ResponseEntity.ok("EVENT_RECEIVED");
    }

    // Gửi tin nhắn ngược lại về Facebook
    @PostMapping("/mock/facebook/send")
    public ResponseEntity<String> sendMessage(@RequestBody Map<String, Object> body) {
        String recipientId = (String) body.get("recipientId");
        String message = (String) body.get("message");

        Map<String, Object> payload = new HashMap<>();
        payload.put("recipient", Map.of("id", recipientId));
        payload.put("message", Map.of("text", message));
        payload.put("messaging_type", "RESPONSE");

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("Authorization", "Bearer " + pageAccessToken);

        try {
            ResponseEntity<String> response = restTemplate.postForEntity(
                FB_API_URL, new HttpEntity<>(payload, headers), String.class
            );
            log.info("FB send response: {}", response.getBody());
            return ResponseEntity.ok(response.getBody());
        } catch (Exception e) {
            log.error("Error sending FB message: {}", e.getMessage());
            return ResponseEntity.status(500).body(e.getMessage());
        }
    }

    // Lấy tên user Facebook
    private String getFacebookUserName(String userId) {
        try {
            String url = "https://graph.facebook.com/" + userId 
                + "?fields=name&access_token=" + pageAccessToken;
            Map<String, Object> result = restTemplate.getForObject(url, Map.class);
            return result != null ? (String) result.get("name") : "Facebook User";
        } catch (Exception e) {
            return "Facebook User";
        }
    }
}