package com.crm.integration.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "integration_logs", schema = "integration_schema")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class IntegrationLog {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "trace_id", length = 100)
    private String traceId;

    @Column(name = "channel_type", length = 30)
    private String channelType;

    @Column(length = 20)
    private String direction;

    @Column(columnDefinition = "TEXT")
    private String payload;

    @Column(length = 20)
    private String status;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}