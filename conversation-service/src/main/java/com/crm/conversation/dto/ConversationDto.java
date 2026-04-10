package com.crm.conversation.dto;

import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

public class ConversationDto {

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CreateConversationRequest {
        private UUID customerId;
        private String channelType;
        private String subject;
        private String firstMessage;
        private String senderType;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ConversationResponse {
        private UUID id;
        private UUID customerId;
        private String customerName;
        private String channelType;
        private String subject;
        private String status;
        private UUID assignedUserId;
        private String assignedUserName;
        private LocalDateTime lastMessageAt;
        private LocalDateTime createdAt;
        private long messageCount;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class SendMessageRequest {
        private UUID conversationId;
        private String content;
        private String senderType;
        private UUID senderId;
        private String messageType;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class MessageResponse {
        private UUID id;
        private UUID conversationId;
        private String senderType;
        private UUID senderId;
        private String channelType;
        private String messageType;
        private String content;
        private String deliveryStatus;
        private LocalDateTime sentAt;
        private LocalDateTime createdAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class AssignRequest {
        private UUID userId;
        private String userName;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class IncomingMessageRequest {
        private String channelType;
        private String externalUserId;
        private String senderName;
        private String content;
        private String messageType;
    }
}