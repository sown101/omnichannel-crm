package com.crm.integration.repository;

import com.crm.integration.entity.IntegrationLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.UUID;

@Repository
public interface IntegrationLogRepository extends JpaRepository<IntegrationLog, UUID> {
    Page<IntegrationLog> findByChannelTypeOrderByCreatedAtDesc(String channelType, Pageable pageable);
    List<IntegrationLog> findTop100ByOrderByCreatedAtDesc();
}