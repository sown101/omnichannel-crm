package com.crm.conversation.controller;

import com.crm.conversation.dto.ConversationDto;
import com.crm.conversation.service.ConversationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/conversations")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ConversationController {

    private final ConversationService conversationService;

    @PostMapping
    public ResponseEntity<ConversationDto.ConversationResponse> create(
            @RequestBody ConversationDto.CreateConversationRequest req) {
        return ResponseEntity.ok(conversationService.createConversation(req));
    }

    @GetMapping
    public ResponseEntity<Page<ConversationDto.ConversationResponse>> getAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID customerId) {    // ← THÊM
        return ResponseEntity.ok(conversationService.getAllConversations(page, size, status, customerId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ConversationDto.ConversationResponse> getOne(@PathVariable UUID id) {
        return ResponseEntity.ok(conversationService.getConversation(id));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<List<ConversationDto.MessageResponse>> getMessages(@PathVariable UUID id) {
        return ResponseEntity.ok(conversationService.getMessages(id));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<ConversationDto.MessageResponse> sendMessage(
            @PathVariable UUID id,
            @RequestBody ConversationDto.SendMessageRequest req) {
        req.setConversationId(id);
        return ResponseEntity.ok(conversationService.sendMessage(req));
    }

    @PutMapping("/{id}/assign")
    public ResponseEntity<ConversationDto.ConversationResponse> assign(
            @PathVariable UUID id,
            @RequestBody ConversationDto.AssignRequest req) {
        return ResponseEntity.ok(conversationService.assignConversation(id, req));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<ConversationDto.ConversationResponse> updateStatus(
            @PathVariable UUID id,
            @RequestParam String status) {
        return ResponseEntity.ok(conversationService.updateStatus(id, status));
    }

    @PostMapping("/incoming")
    public ResponseEntity<ConversationDto.ConversationResponse> incoming(
            @RequestBody ConversationDto.IncomingMessageRequest req) {
        return ResponseEntity.ok(conversationService.handleIncoming(req));
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Conversation Service is running");
    }
}