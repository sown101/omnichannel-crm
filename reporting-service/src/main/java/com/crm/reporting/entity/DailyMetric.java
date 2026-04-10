package com.crm.reporting.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "daily_metrics", schema = "reporting_schema",
       uniqueConstraints = @UniqueConstraint(columnNames = "report_date"))
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class DailyMetric {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "report_date", nullable = false)
    private LocalDate reportDate;

    @Column(name = "total_customers")
    private Integer totalCustomers = 0;

    @Column(name = "total_conversations")
    private Integer totalConversations = 0;

    @Column(name = "open_tickets")
    private Integer openTickets = 0;

    @Column(name = "closed_tickets")
    private Integer closedTickets = 0;

    @Column(name = "bot_handled_conversations")
    private Integer botHandledConversations = 0;

    @Column(name = "agent_handled_conversations")
    private Integer agentHandledConversations = 0;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}