package com.crm.ticket.controller;

import com.crm.ticket.entity.Ticket;
import com.crm.ticket.entity.TicketComment;
import com.crm.ticket.service.TicketService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TicketController {

    private final TicketService ticketService;

    @PostMapping
    public ResponseEntity<Ticket> create(@RequestBody TicketService.CreateTicketRequest req) {
        return ResponseEntity.ok(ticketService.createTicket(req));
    }

    @GetMapping
    public ResponseEntity<Page<Ticket>> getAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ticketService.getAllTickets(page, size, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Ticket> getOne(@PathVariable UUID id) {
        return ResponseEntity.ok(ticketService.getTicket(id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Ticket> update(@PathVariable UUID id, @RequestBody TicketService.UpdateTicketRequest req) {
        return ResponseEntity.ok(ticketService.updateTicket(id, req));
    }

    @PostMapping("/{id}/comments")
    public ResponseEntity<TicketComment> addComment(@PathVariable UUID id, @RequestBody CommentRequest req) {
        return ResponseEntity.ok(ticketService.addComment(id, req.getUserId(), req.getContent()));
    }

    @GetMapping("/{id}/comments")
    public ResponseEntity<List<TicketComment>> getComments(@PathVariable UUID id) {
        return ResponseEntity.ok(ticketService.getComments(id));
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Long>> getStats() {
        return ResponseEntity.ok(ticketService.getStats());
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Ticket Service is running");
    }

    @Data
    public static class CommentRequest {
        private UUID userId;
        private String content;
    }
}