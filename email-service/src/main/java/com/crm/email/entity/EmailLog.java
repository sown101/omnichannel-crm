package com.crm.email.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "email_logs", schema = "integration_schema")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EmailLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "from_email")
    private String fromEmail;

    @Column(name = "to_email")
    private String toEmail;

    private String subject;

    @Column(name = "content", columnDefinition = "TEXT")  // ← đổi từ body → content
    private String body;  // giữ tên field Java, chỉ đổi column name

    private String direction;   // INBOUND / OUTBOUND

    private String status;      // SENT / FAILED / RECEIVED

    @Column(name = "sent_at")
    private LocalDateTime sentAt;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (sentAt == null) sentAt = LocalDateTime.now();
    }
}