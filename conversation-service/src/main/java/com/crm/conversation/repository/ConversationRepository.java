package com.crm.conversation.repository;

import com.crm.conversation.entity.Conversation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface ConversationRepository extends JpaRepository<Conversation, UUID> {
    Page<Conversation> findByStatus(String status, Pageable pageable);
    Page<Conversation> findByCustomerId(UUID customerId, Pageable pageable);
    List<Conversation> findByAssignedUserId(UUID userId);
    long countByStatus(String status);
    Page<Conversation> findByCustomerIdAndStatus(UUID customerId, String status, Pageable pageable);
    List<Conversation> findByCustomerIdAndChannelTypeAndStatusNot(
    UUID customerId, String channelType, String status);
}