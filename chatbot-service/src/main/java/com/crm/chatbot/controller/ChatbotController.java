package com.crm.chatbot.controller;

import com.crm.chatbot.entity.FaqEntry;
import com.crm.chatbot.service.ChatbotService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/chatbot")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ChatbotController {

    private final ChatbotService chatbotService;

    @PostMapping("/ask")
    public ResponseEntity<Map<String, Object>> ask(@RequestBody AskRequest req) {
        var response = chatbotService.processMessage(req.getMessage(),
                req.getConversationId() != null ? req.getConversationId() : UUID.randomUUID());
        return ResponseEntity.ok(Map.of(
            "answer", response.answer(),
            "intent", response.intent(),
            "confidence", response.confidence(),
            "handled", response.handled()
        ));
    }

    @GetMapping("/faqs")
    public ResponseEntity<List<FaqEntry>> getFaqs() {
        return ResponseEntity.ok(chatbotService.getAllFaqs());
    }

    @PostMapping("/faqs")
    public ResponseEntity<FaqEntry> createFaq(@RequestBody FaqEntry faq) {
        return ResponseEntity.ok(chatbotService.createFaq(faq));
    }

    @DeleteMapping("/faqs/{id}")
    public ResponseEntity<Void> deleteFaq(@PathVariable UUID id) {
        chatbotService.deleteFaq(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Chatbot Service is running");
    }

    @Data
    public static class AskRequest {
        private String message;
        private UUID conversationId;
    }
}