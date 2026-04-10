package com.crm.chatbot.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "faq_entries", schema = "chatbot_schema")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class FaqEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "question_pattern", nullable = false)
    private String questionPattern;

    @Column(name = "answer_template", nullable = false, columnDefinition = "TEXT")
    private String answerTemplate;

    private String intent;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}