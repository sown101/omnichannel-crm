package com.crm.ticket.repository;

import com.crm.ticket.entity.Ticket;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, UUID> {
    Page<Ticket> findByStatus(String status, Pageable pageable);
    Page<Ticket> findByAssignedUserId(UUID userId, Pageable pageable);
    Page<Ticket> findByCustomerId(UUID customerId, Pageable pageable);
    long countByStatus(String status);
}