package com.crm.chatbot.repository;

import com.crm.chatbot.entity.ChatbotLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface ChatbotLogRepository extends JpaRepository<ChatbotLog, UUID> {
    List<ChatbotLog> findByConversationIdOrderByCreatedAtAsc(UUID conversationId);
    long countByHandledTrue();
}