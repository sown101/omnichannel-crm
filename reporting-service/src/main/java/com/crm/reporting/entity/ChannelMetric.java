package com.crm.reporting.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "channel_metrics", schema = "reporting_schema")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class ChannelMetric {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "report_date", nullable = false)
    private LocalDate reportDate;

    @Column(name = "channel_type", length = 30)
    private String channelType;

    @Column(name = "message_count")
    private Integer messageCount = 0;

    @Column(name = "conversation_count")
    private Integer conversationCount = 0;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}