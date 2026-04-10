package com.crm.email.controller;

import com.crm.email.entity.EmailLog;
import com.crm.email.repository.EmailLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/email")
@RequiredArgsConstructor
@Slf4j
public class EmailController {

    private final JavaMailSender mailSender;
    private final EmailLogRepository emailLogRepo;

    @Value("${spring.mail.username}")
    private String fromEmail;

    // ── Gửi email cho khách hàng ──────────────────────────
    @PostMapping("/send")
    public ResponseEntity<?> sendEmail(@RequestBody Map<String, String> req) {
        String to      = req.get("to");
        String subject = req.get("subject");
        String body    = req.get("body");

        if (to == null || !to.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email không hợp lệ"));
        }

        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(fromEmail);
            msg.setTo(to);
            msg.setSubject(subject != null ? subject : "Hỗ trợ từ OmniCRM");
            msg.setText(body != null ? body : "");
            mailSender.send(msg);

            // Lưu log
            EmailLog log2 = EmailLog.builder()
                    .fromEmail(fromEmail)
                    .toEmail(to)
                    .subject(subject)
                    .body(body)
                    .direction("OUTBOUND")
                    .status("SENT")
                    .sentAt(LocalDateTime.now())
                    .build();
            emailLogRepo.save(log2);

            log.info("Email sent to customer: {}", to);
            return ResponseEntity.ok(Map.of("status", "SENT", "to", to));

        } catch (Exception e) {
            log.error("Failed to send email to {}: {}", to, e.getMessage());

            EmailLog log2 = EmailLog.builder()
                    .fromEmail(fromEmail)
                    .toEmail(to)
                    .subject(subject)
                    .body(body)
                    .direction("OUTBOUND")
                    .status("FAILED")
                    .build();
            emailLogRepo.save(log2);

            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

    // ── Khách hàng gửi email vào (simulate inbound) ───────
    @PostMapping("/receive")
    public ResponseEntity<?> receiveEmail(@RequestBody Map<String, String> req) {
        String from    = req.get("from");
        String subject = req.get("subject");
        String body    = req.get("body");

        // Lưu log email đến
        EmailLog log2 = EmailLog.builder()
                .fromEmail(from)
                .toEmail(fromEmail)
                .subject(subject)
                .body(body)
                .direction("INBOUND")
                .status("RECEIVED")
                .sentAt(LocalDateTime.now())
                .build();
        emailLogRepo.save(log2);

        // Forward sang Integration Service để tạo hội thoại
        try {
            org.springframework.web.reactive.function.client.WebClient
                .builder().build()
                .post()
                .uri("http://integration-service:8088/api/integrations/route")
                .bodyValue(Map.of(
                    "channelType",    "EMAIL",
                    "externalUserId", from,
                    "senderName",     from.split("@")[0],
                    "content",        (subject != null ? "[" + subject + "] " : "") + (body != null ? body : ""),
                    "messageType",    "TEXT"
                ))
                .retrieve()
                .bodyToMono(String.class)
                .subscribe(
                    r -> log.info("Email forwarded to integration service"),
                    err -> log.error("Failed to forward email: {}", err.getMessage())
                );
        } catch (Exception e) {
            log.warn("Could not forward to integration: {}", e.getMessage());
        }

        return ResponseEntity.ok(Map.of("status", "RECEIVED"));
    }

    // ── Xem lịch sử email ─────────────────────────────────
    @GetMapping("/logs")
    public ResponseEntity<List<EmailLog>> getLogs() {
        return ResponseEntity.ok(emailLogRepo.findAll());
    }
}