package com.crm.customer.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "customer_channels", schema = "customer_schema",
       uniqueConstraints = @UniqueConstraint(columnNames = {"channel_type", "external_user_id"}))
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class CustomerChannel {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "customer_id", nullable = false)
    private UUID customerId;

    @Column(name = "channel_type", nullable = false, length = 30)
    private String channelType;

    @Column(name = "external_user_id", nullable = false, length = 100)
    private String externalUserId;

    @Column(name = "external_username", length = 100)
    private String externalUsername;

    @Column(name = "external_email", length = 100)
    private String externalEmail;

    @Column(name = "external_phone", length = 20)
    private String externalPhone;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}