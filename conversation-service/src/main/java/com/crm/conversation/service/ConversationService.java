package com.crm.conversation.service;

import com.crm.conversation.dto.ConversationDto;
import com.crm.conversation.entity.Conversation;
import com.crm.conversation.entity.Message;
import com.crm.conversation.repository.ConversationRepository;
import com.crm.conversation.repository.MessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class ConversationService {

    private final ConversationRepository conversationRepo;
    private final MessageRepository messageRepo;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final SimpMessagingTemplate messagingTemplate;
    private final WebClient.Builder webClientBuilder;

    @Value("${services.customer-url:http://customer-service:8082}")  // ← sửa
    private String customerServiceUrl;

    @Value("${services.facebook-connector-url:http://facebook-connector:8090}")
    private String facebookConnectorUrl;

    @Value("${services.zalo-connector-url:http://zalo-connector:8091}")
    private String zaloConnectorUrl;

    @Transactional
    public ConversationDto.ConversationResponse createConversation(ConversationDto.CreateConversationRequest req) {
        Conversation conversation = Conversation.builder()
                .customerId(req.getCustomerId())
                .channelType(req.getChannelType())
                .subject(req.getSubject() != null ? req.getSubject() : "New Conversation")
                .status("OPEN")
                .lastMessageAt(LocalDateTime.now())
                .build();
        conversation = conversationRepo.save(conversation);

        if (req.getFirstMessage() != null) {
            Message msg = Message.builder()
                    .conversationId(conversation.getId())
                    .senderType(req.getSenderType() != null ? req.getSenderType() : "CUSTOMER")
                    .channelType(req.getChannelType())
                    .messageType("TEXT")
                    .content(req.getFirstMessage())
                    .deliveryStatus("SENT")
                    .sentAt(LocalDateTime.now())
                    .build();
            messageRepo.save(msg);
        }

        ConversationDto.ConversationResponse response = toResponse(conversation);
        try {
            kafkaTemplate.send("conversation.created", conversation.getId().toString(), response);
            messagingTemplate.convertAndSend("/topic/conversations", response);
        } catch (Exception e) {
            log.warn("Event publish failed: {}", e.getMessage());
        }
        return response;
    }

    public Page<ConversationDto.ConversationResponse> getAllConversations(
            int page, int size, String status, UUID customerId) {
        PageRequest pageReq = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "lastMessageAt"));

        if (customerId != null && status != null && !status.isBlank()) {
            return conversationRepo.findByCustomerIdAndStatus(customerId, status, pageReq)
                    .map(this::toResponse);
        } else if (customerId != null) {
            return conversationRepo.findByCustomerId(customerId, pageReq)
                    .map(this::toResponse);
        } else if (status != null && !status.isBlank()) {
            return conversationRepo.findByStatus(status, pageReq)
                    .map(this::toResponse);
        }
        return conversationRepo.findAll(pageReq).map(this::toResponse);
    }

    public ConversationDto.ConversationResponse getConversation(UUID id) {
        return conversationRepo.findById(id)
                .map(this::toResponse)
                .orElseThrow(() -> new RuntimeException("Conversation not found: " + id));
    }

    public List<ConversationDto.MessageResponse> getMessages(UUID conversationId) {
        return messageRepo.findByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream().map(this::toMessageResponse).toList();
    }

    @Transactional
    public ConversationDto.MessageResponse sendMessage(ConversationDto.SendMessageRequest req) {
        Conversation conv = conversationRepo.findById(req.getConversationId())
                .orElseThrow(() -> new RuntimeException("Conversation not found"));

        Message msg = Message.builder()
                .conversationId(req.getConversationId())
                .senderType(req.getSenderType() != null ? req.getSenderType() : "AGENT")
                .senderId(req.getSenderId())
                .channelType(conv.getChannelType())
                .messageType(req.getMessageType() != null ? req.getMessageType() : "TEXT")
                .content(req.getContent())
                .deliveryStatus("SENT")
                .sentAt(LocalDateTime.now())
                .build();
        msg = messageRepo.save(msg);

        conv.setLastMessageAt(LocalDateTime.now());
        if ("AGENT".equals(req.getSenderType()) && "OPEN".equals(conv.getStatus())) {
            conv.setStatus("AGENT_HANDLING");
        }
        conversationRepo.save(conv);

        ConversationDto.MessageResponse msgResponse = toMessageResponse(msg);
        try {
            kafkaTemplate.send("message.sent", msg.getId().toString(), msgResponse);
            messagingTemplate.convertAndSend("/topic/conversation/" + req.getConversationId(), msgResponse);
        } catch (Exception e) {
            log.warn("Event publish failed: {}", e.getMessage());
        }

        // Forward tin nhắn agent về kênh gốc
        if ("AGENT".equals(req.getSenderType()) || "BOT".equals(req.getSenderType())) {
            forwardToChannel(conv, req.getContent());
        }

        return msgResponse;
    }

    /**
     * Forward tin nhắn về kênh gốc (Facebook, Zalo, SMS...)
     */
    private void forwardToChannel(Conversation conv, String content) {
        try {
            String channelType = conv.getChannelType();
            UUID customerId = conv.getCustomerId();

            // Lấy externalUserId của customer trên kênh đó
            Map customerChannel = webClientBuilder.build()
                    .get()
                    .uri(customerServiceUrl + "/api/customers/{id}/channel/{channelType}",
                            customerId, channelType)
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (customerChannel == null) {
                log.warn("No channel found for customer {} on {}", customerId, channelType);
                return;
            }
            String externalUserId = (String) customerChannel.get("externalUserId");
            if (externalUserId == null) return;

            log.info("Forwarding to {} for user {}", channelType, externalUserId);

            switch (channelType) {
                case "FACEBOOK" -> webClientBuilder.build()
                        .post()
                        .uri(facebookConnectorUrl + "/mock/facebook/send")
                        .bodyValue(Map.of("recipientId", externalUserId, "message", content))
                        .retrieve()
                        .bodyToMono(String.class)
                        .subscribe(
                            r -> log.info("Sent to Facebook: {}", externalUserId),
                            err -> log.warn("Facebook send failed: {}", err.getMessage())
                        );

                case "ZALO" -> webClientBuilder.build()
                        .post()
                        .uri(zaloConnectorUrl + "/mock/zalo/send")
                        .bodyValue(Map.of("recipientId", externalUserId, "message", content))
                        .retrieve()
                        .bodyToMono(String.class)
                        .subscribe(
                            r -> log.info("Sent to Zalo: {}", externalUserId),
                            err -> log.warn("Zalo send failed: {}", err.getMessage())
                        );

                case "EMAIL" -> webClientBuilder.build()   // ← THÊM MỚI
                        .post()
                        .uri("http://email-service:8089/api/email/send")
                        .bodyValue(Map.of(
                            "to",      externalUserId,   // externalUserId của EMAIL = địa chỉ email khách
                            "subject", "Phản hồi từ OmniCRM",
                            "body",    content
                        ))
                        .retrieve()
                        .bodyToMono(String.class)
                        .subscribe(
                            r -> log.info("Email sent to customer: {}", externalUserId),
                            err -> log.warn("Email send failed: {}", err.getMessage())
                        );

                default -> log.info("Channel {} does not support outbound reply", channelType);
            }
        } catch (Exception e) {
            log.warn("Forward to channel failed: {}", e.getMessage());
        }
    }

    @Transactional
    public ConversationDto.ConversationResponse assignConversation(UUID conversationId, ConversationDto.AssignRequest req) {
        Conversation conv = conversationRepo.findById(conversationId)
                .orElseThrow(() -> new RuntimeException("Conversation not found"));
        conv.setAssignedUserId(req.getUserId());
        conv.setStatus("AGENT_HANDLING");
        ConversationDto.ConversationResponse response = toResponse(conversationRepo.save(conv));

        // Thông báo riêng cho agent được phân công
        try {
            messagingTemplate.convertAndSend(
                "/topic/agent/" + req.getUserId() + "/notifications",
                Map.of(
                    "type", "ASSIGNED",
                    "conversationId", conversationId,
                    "channelType", conv.getChannelType(),
                    "message", "Bạn vừa được phân công một hội thoại mới từ kênh " + conv.getChannelType()
                )
            );
            // Broadcast cập nhật danh sách cho tất cả
            messagingTemplate.convertAndSend("/topic/conversations", response);
        } catch (Exception e) {
            log.warn("Notification failed: {}", e.getMessage());
        }

        return response;
    }

    @Transactional
    public ConversationDto.ConversationResponse updateStatus(UUID conversationId, String status) {
        Conversation conv = conversationRepo.findById(conversationId)
                .orElseThrow(() -> new RuntimeException("Conversation not found"));
        conv.setStatus(status);
        return toResponse(conversationRepo.save(conv));
    }

    @Transactional
    public ConversationDto.ConversationResponse handleIncoming(ConversationDto.IncomingMessageRequest req) {
        // Validate input
        if (req.getChannelType() == null || req.getExternalUserId() == null) {
            throw new RuntimeException("channelType and externalUserId are required");
        }

        // Resolve customer — nếu lỗi trả về 400 rõ ràng
        UUID customerId;
        try {
            customerId = resolveCustomerId(
                req.getChannelType(),
                req.getExternalUserId(),
                req.getSenderName()
            );
        } catch (Exception e) {
            log.error("Cannot handle incoming message — customer resolution failed: {}", e.getMessage());
            throw new RuntimeException("Customer resolution failed: " + e.getMessage());
        }

        // Tìm conversation đang mở (dùng DB query thay vì findAll)
        List<Conversation> existing = conversationRepo
                .findByCustomerIdAndChannelTypeAndStatusNot(
                    customerId, req.getChannelType(), "CLOSED");

        Conversation conv;
        if (!existing.isEmpty()) {
            conv = existing.get(0);
        } else {
            conv = Conversation.builder()
                    .customerId(customerId)
                    .channelType(req.getChannelType())
                    .subject("Conversation via " + req.getChannelType())
                    .status("OPEN")
                    .lastMessageAt(LocalDateTime.now())
                    .build();
            conv = conversationRepo.save(conv);
        }

        Message msg = Message.builder()
                .conversationId(conv.getId())
                .senderType("CUSTOMER")
                .channelType(req.getChannelType())
                .messageType(req.getMessageType() != null ? req.getMessageType() : "TEXT")
                .content(req.getContent())
                .deliveryStatus("SENT")
                .sentAt(LocalDateTime.now())
                .build();
        messageRepo.save(msg);
        conv.setLastMessageAt(LocalDateTime.now());
        conversationRepo.save(conv);

        ConversationDto.ConversationResponse response = toResponse(conv);
        try {
            kafkaTemplate.send("message.incoming", conv.getId().toString(), Map.of(
                "conversationId",  conv.getId(),
                "customerId",      customerId,
                "content",         req.getContent(),
                "channelType",     req.getChannelType(),
                "externalUserId",  req.getExternalUserId() != null ? req.getExternalUserId() : ""
            ));
            messagingTemplate.convertAndSend("/topic/conversations", response);
            messagingTemplate.convertAndSend("/topic/conversation/" + conv.getId(), toMessageResponse(msg));
        } catch (Exception e) {
            log.warn("Event publish failed: {}", e.getMessage());
        }

        // Detect email trong tin nhắn và auto-link customer
        detectAndLinkEmail(req.getContent(), req.getChannelType(), req.getExternalUserId(), customerId);

        return response;
    }

    private UUID resolveCustomerId(String channelType, String externalUserId, String name) {
        // Bước 1: Nếu là EMAIL → thử tìm customer có email đó trước
        if ("EMAIL".equals(channelType) && externalUserId != null && externalUserId.contains("@")) {
            try {
                Map byEmail = webClientBuilder.build().get()
                        .uri(customerServiceUrl + "/api/customers/by-email?email=" + externalUserId)
                        .retrieve()
                        .bodyToMono(Map.class)
                        .block();
                if (byEmail != null && byEmail.get("id") != null) {
                    log.info("Found existing customer by email: {}", externalUserId);
                    return UUID.fromString(byEmail.get("id").toString());
                }
            } catch (Exception e) {
                log.warn("by-email lookup failed, fallback to findOrCreate: {}", e.getMessage());
            }
        }

        // Bước 2: findOrCreate theo channel — LUÔN trả về customer
        // Endpoint này tạo mới nếu chưa có → không bao giờ null
        try {
            Map result = webClientBuilder.build().get()
                    .uri(customerServiceUrl + "/api/customers/channel/{ct}/{eid}?name={name}",
                            channelType,
                            externalUserId,
                            name != null ? name : "Guest")
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (result != null && result.get("id") != null) {
                return UUID.fromString(result.get("id").toString());
            }
        } catch (Exception e) {
            log.error("findOrCreate failed for {}/{}: {}", channelType, externalUserId, e.getMessage());
        }

        // Bước 3: Last resort — tạo customer mới trực tiếp qua POST
        // Chỉ đến đây nếu GET bị lỗi (network timeout, v.v.)
        try {
            log.warn("Falling back to POST create customer for {}/{}", channelType, externalUserId);
            Map created = webClientBuilder.build().post()
                    .uri(customerServiceUrl + "/api/customers")
                    .bodyValue(Map.of(
                        "fullName",       name != null ? name : "Guest",
                        "channelType",    channelType,
                        "externalUserId", externalUserId,
                        "source",         channelType
                    ))
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (created != null && created.get("id") != null) {
                return UUID.fromString(created.get("id").toString());
            }
        } catch (Exception e) {
            log.error("POST create customer also failed: {}", e.getMessage());
        }

        // Không bao giờ nên đến đây — nhưng nếu customer-service hoàn toàn down
        // thì ném exception rõ ràng thay vì UUID ảo
        throw new RuntimeException(
            "Customer service unavailable — cannot process message from " + channelType + "/" + externalUserId
        );
    }

    private ConversationDto.ConversationResponse toResponse(Conversation c) {
        // Lấy tên customer (best-effort, không block nếu lỗi)
        String customerName = null;
        try {
            Map customer = webClientBuilder.build().get()
                    .uri(customerServiceUrl + "/api/customers/" + c.getCustomerId())
                    .retrieve().bodyToMono(Map.class).block();
            if (customer != null) customerName = (String) customer.get("fullName");
        } catch (Exception ignored) {}

        return ConversationDto.ConversationResponse.builder()
                .id(c.getId())
                .customerId(c.getCustomerId())
                .customerName(customerName)           // ← thêm
                .channelType(c.getChannelType())
                .subject(c.getSubject())
                .status(c.getStatus())
                .assignedUserId(c.getAssignedUserId())
                .lastMessageAt(c.getLastMessageAt())
                .createdAt(c.getCreatedAt())
                .messageCount(messageRepo.countByConversationId(c.getId()))
                .build();
    }

    private ConversationDto.MessageResponse toMessageResponse(Message m) {
        return ConversationDto.MessageResponse.builder()
                .id(m.getId())
                .conversationId(m.getConversationId())
                .senderType(m.getSenderType())
                .senderId(m.getSenderId())
                .channelType(m.getChannelType())
                .messageType(m.getMessageType())
                .content(m.getContent())
                .deliveryStatus(m.getDeliveryStatus())
                .sentAt(m.getSentAt())
                .createdAt(m.getCreatedAt())
                .build();
    }

        /**
     * Phát hiện email trong tin nhắn và tự động link channel
     */
    private void detectAndLinkEmail(String content, String channelType, String externalUserId, UUID currentCustomerId) {
        java.util.regex.Pattern emailPattern = java.util.regex.Pattern
                .compile("[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}");
        java.util.regex.Matcher matcher = emailPattern.matcher(content);
        if (!matcher.find()) return;

        String foundEmail = matcher.group();
        log.info("Email detected in message: {} from channel {} user {}",
                foundEmail, channelType, externalUserId);

        try {
            Map existingCustomer = webClientBuilder.build().get()
                    .uri(customerServiceUrl + "/api/customers/by-email?email=" + foundEmail)
                    .retrieve()
                    .bodyToMono(Map.class)
                    .block();

            if (existingCustomer != null && existingCustomer.get("id") != null) {
                UUID existingId = UUID.fromString(existingCustomer.get("id").toString());

                if (!existingId.equals(currentCustomerId)) {
                    // Link channel hiện tại vào customer có email
                    webClientBuilder.build().post()
                            .uri(customerServiceUrl + "/api/customers/" + existingId + "/link-channel")
                            .bodyValue(Map.of(
                                "channelType",      channelType,
                                "externalUserId",   externalUserId,
                                "externalUsername", externalUserId
                            ))
                            .retrieve()
                            .bodyToMono(Map.class)
                            .block(); // block để đảm bảo link xong trước khi update conv

                    // ← THÊM: Cập nhật tất cả conversation của currentCustomerId sang existingId
                    List<Conversation> convs = conversationRepo.findAll().stream()
                            .filter(c -> c.getCustomerId().equals(currentCustomerId))
                            .toList();
                    for (Conversation c : convs) {
                        c.setCustomerId(existingId);
                        conversationRepo.save(c);
                    }
                    log.info("Migrated {} conversations from customer {} to {}",
                            convs.size(), currentCustomerId, existingId);
                }
            } else {
                // Chưa có customer với email này → update email cho customer hiện tại
                webClientBuilder.build().put()
                        .uri(customerServiceUrl + "/api/customers/" + currentCustomerId)
                        .bodyValue(Map.of("email", foundEmail))
                        .retrieve()
                        .bodyToMono(Map.class)
                        .subscribe(
                            r -> log.info("Updated email {} for customer {}", foundEmail, currentCustomerId),
                            err -> log.warn("Update email failed: {}", err.getMessage())
                        );
            }
        } catch (Exception e) {
            log.warn("detectAndLinkEmail failed: {}", e.getMessage());
        }
    }

        /**
     * Lắng nghe Kafka ticket.created → push WebSocket /topic/tickets
     * để frontend nhận thông báo real-time
     */
    @KafkaListener(topics = "ticket.created", groupId = "conversation-service-ticket")
    public void onTicketCreated(Map<String, Object> ticket) {
        log.info("Forwarding ticket.created to WebSocket: {}", ticket.get("id"));
        try {
            messagingTemplate.convertAndSend("/topic/tickets", ticket);
        } catch (Exception e) {
            log.warn("Failed to push ticket notification via WebSocket: {}", e.getMessage());
        }
    }
}