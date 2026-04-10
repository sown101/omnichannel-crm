package com.crm.notification.service;

import com.crm.notification.entity.Notification;
import com.crm.notification.repository.NotificationRepository;
import com.crm.notification.service.NotificationService.SendNotificationRequest;


import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepo;
    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")   // Lấy từ application.yml
    private String fromEmail;

    public Notification sendNotification(SendNotificationRequest req) {
        Notification notif = Notification.builder()
                .type(req.getType())
                .target(req.getTarget())
                .title(req.getTitle())
                .content(req.getContent())
                .status("PENDING")
                .relatedEntityType(req.getRelatedEntityType())
                .relatedEntityId(req.getRelatedEntityId())
                .build();
        notif = notificationRepo.save(notif);

        try {
            if ("EMAIL".equals(req.getType()) && req.getTarget() != null && req.getTarget().contains("@")) {
                sendEmail(req.getTarget(), req.getTitle(), req.getContent());
            }
            notif.setStatus("SENT");
            notif.setSentAt(LocalDateTime.now());
        } catch (Exception e) {
            log.error("Failed to send notification: {}", e.getMessage());
            notif.setStatus("FAILED");
        }
        return notificationRepo.save(notif);
    }

    private void sendEmail(String to, String subject, String content) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setFrom(fromEmail);          // ← Dùng Gmail thật thay vì "noreply@crm.com"
        msg.setTo(to);
        msg.setSubject(subject != null ? subject : "CRM Notification");
        msg.setText(content);
        mailSender.send(msg);
        log.info("Email sent from {} to {}", fromEmail, to);
    }

    @KafkaListener(topics = "ticket.created", groupId = "notification-service")
    public void onTicketCreated(Map<String, Object> ticket) {
        log.info("Ticket created event received: {}", ticket);
        try {
            String title      = ticket.get("title")    != null ? ticket.get("title").toString()    : "Ticket mới";
            String priority   = ticket.get("priority") != null ? ticket.get("priority").toString()  : "MEDIUM";
            String ticketId   = ticket.get("id")       != null ? ticket.get("id").toString()        : "N/A";
            String assignedId = ticket.get("assignedUserId") != null ? ticket.get("assignedUserId").toString() : null;

            String emailBody =
                "Ticket mới được tạo trong hệ thống OmniCRM:\n\n" +
                "Tiêu đề  : " + title    + "\n" +
                "Ưu tiên  : " + priority + "\n" +
                "Ticket ID: " + ticketId + "\n\n" +
                "Vui lòng đăng nhập tại http://localhost:3000/tickets để xử lý.";

            if (assignedId != null) {
                // Có agent được assign → gửi email cho agent đó
                // Gọi auth-service để lấy email của agent
                try {
                    org.springframework.web.reactive.function.client.WebClient
                        .builder().build()
                        .get()
                        .uri("http://auth-service:8081/api/auth/users/" + assignedId)
                        .retrieve()
                        .bodyToMono(Map.class)
                        .subscribe(agent -> {
                            if (agent != null && agent.get("email") != null) {
                                String agentEmail = agent.get("email").toString();
                                sendNotification(new SendNotificationRequest(
                                    "EMAIL", agentEmail,
                                    "[OmniCRM] Ticket mới được giao: " + title,
                                    emailBody, "TICKET",
                                    ticket.get("id") != null ? UUID.fromString(ticketId) : null
                                ));
                                log.info("Ticket notification sent to agent: {}", agentEmail);
                            }
                        });
                } catch (Exception e) {
                    log.warn("Could not get agent email: {}", e.getMessage());
                }
            }

            // Luôn gửi về admin (fromEmail) để biết có ticket mới
            sendNotification(new SendNotificationRequest(
                "EMAIL", fromEmail,
                "[OmniCRM] Ticket mới: " + title,
                emailBody, "TICKET",
                ticket.get("id") != null ? UUID.fromString(ticketId) : null
            ));

        } catch (Exception e) {
            log.error("Error processing ticket.created event: {}", e.getMessage());
        }
    }

    @Data
    public static class SendNotificationRequest {
        private String type;
        private String target;
        private String title;
        private String content;
        private String relatedEntityType;
        private UUID relatedEntityId;

        public SendNotificationRequest() {}
        public SendNotificationRequest(String type, String target, String title,
                                       String content, String entityType, UUID entityId) {
            this.type = type;
            this.target = target;
            this.title = title;
            this.content = content;
            this.relatedEntityType = entityType;
            this.relatedEntityId = entityId;
        }
    }
}