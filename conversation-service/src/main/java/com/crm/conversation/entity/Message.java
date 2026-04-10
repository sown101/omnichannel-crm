package com.crm.conversation.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "messages", schema = "conversation_schema")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class Message {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "conversation_id", nullable = false)
    private UUID conversationId;

    @Column(name = "sender_type", nullable = false, length = 30)
    private String senderType;

    @Column(name = "sender_id")
    private UUID senderId;

    @Column(name = "channel_type", nullable = false, length = 30)
    private String channelType;

    @Column(name = "message_type", nullable = false, length = 30)
    private String messageType;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "external_message_id", length = 100)
    private String externalMessageId;

    @Column(name = "delivery_status", length = 30)
    private String deliveryStatus;

    @Column(name = "sent_at")
    private LocalDateTime sentAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}