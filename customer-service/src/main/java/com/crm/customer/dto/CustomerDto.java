package com.crm.customer.dto;

import lombok.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public class CustomerDto {

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CreateCustomerRequest {
        private String fullName;
        private String email;
        private String phone;
        private String source;
        private String channelType;
        private String externalUserId;
        private String externalUsername;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class UpdateCustomerRequest {
        private String fullName;
        private String email;
        private String phone;
        private String avatarUrl;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class CustomerResponse {
        private UUID id;
        private String fullName;
        private String email;
        private String phone;
        private String avatarUrl;
        private String source;
        private List<ChannelInfo> channels;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    @Data @NoArgsConstructor @AllArgsConstructor @Builder
    public static class ChannelInfo {
        private UUID id;
        private String channelType;
        private String externalUserId;
        private String externalUsername;
        private String externalEmail;
        private String externalPhone;
    }
}