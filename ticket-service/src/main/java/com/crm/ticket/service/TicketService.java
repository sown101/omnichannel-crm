package com.crm.ticket.service;

import com.crm.ticket.entity.Ticket;
import com.crm.ticket.entity.TicketComment;
import com.crm.ticket.repository.TicketCommentRepository;
import com.crm.ticket.repository.TicketRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class TicketService {

    private final TicketRepository ticketRepo;
    private final TicketCommentRepository commentRepo;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Transactional
    public Ticket createTicket(CreateTicketRequest req) {
        Ticket ticket = Ticket.builder()
                .customerId(req.getCustomerId())
                .conversationId(req.getConversationId())
                .title(req.getTitle())
                .description(req.getDescription())
                .priority(req.getPriority() != null ? req.getPriority() : "MEDIUM")
                .status("OPEN")
                .assignedUserId(req.getAssignedUserId())
                .createdBy(req.getCreatedBy())
                .build();
        ticket = ticketRepo.save(ticket);
        try {
            kafkaTemplate.send("ticket.created", ticket.getId().toString(), ticket);
        } catch (Exception e) {
            log.warn("Kafka send failed: {}", e.getMessage());
        }
        return ticket;
    }

    public Page<Ticket> getAllTickets(int page, int size, String status) {
        PageRequest req = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return status != null && !status.isBlank()
                ? ticketRepo.findByStatus(status, req)
                : ticketRepo.findAll(req);
    }

    public Ticket getTicket(UUID id) {
        return ticketRepo.findById(id).orElseThrow(() -> new RuntimeException("Ticket not found"));
    }

    @Transactional
    public Ticket updateTicket(UUID id, UpdateTicketRequest req) {
        Ticket ticket = getTicket(id);
        if (req.getTitle() != null) ticket.setTitle(req.getTitle());
        if (req.getDescription() != null) ticket.setDescription(req.getDescription());
        if (req.getPriority() != null) ticket.setPriority(req.getPriority());
        if (req.getStatus() != null) {
            ticket.setStatus(req.getStatus());
            if ("CLOSED".equals(req.getStatus()) || "RESOLVED".equals(req.getStatus())) {
                ticket.setClosedAt(LocalDateTime.now());
            }
        }
        if (req.getAssignedUserId() != null) ticket.setAssignedUserId(req.getAssignedUserId());
        return ticketRepo.save(ticket);
    }

    @Transactional
    public TicketComment addComment(UUID ticketId, UUID userId, String content) {
        TicketComment comment = TicketComment.builder()
                .ticketId(ticketId)
                .userId(userId)
                .commentContent(content)
                .build();
        return commentRepo.save(comment);
    }

    public List<TicketComment> getComments(UUID ticketId) {
        return commentRepo.findByTicketIdOrderByCreatedAtAsc(ticketId);
    }

    public Map<String, Long> getStats() {
        return Map.of(
            "OPEN", ticketRepo.countByStatus("OPEN"),
            "IN_PROGRESS", ticketRepo.countByStatus("IN_PROGRESS"),
            "RESOLVED", ticketRepo.countByStatus("RESOLVED"),
            "CLOSED", ticketRepo.countByStatus("CLOSED"),
            "TOTAL", ticketRepo.count()
        );
    }

    @Data
    public static class CreateTicketRequest {
        private UUID customerId;
        private UUID conversationId;
        private String title;
        private String description;
        private String priority;
        private UUID assignedUserId;
        private UUID createdBy;
    }

    @Data
    public static class UpdateTicketRequest {
        private String title;
        private String description;
        private String priority;
        private String status;
        private UUID assignedUserId;
    }
}