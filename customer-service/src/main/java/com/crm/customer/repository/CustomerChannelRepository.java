package com.crm.customer.repository;

import com.crm.customer.entity.CustomerChannel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CustomerChannelRepository extends JpaRepository<CustomerChannel, UUID> {
    List<CustomerChannel> findByCustomerId(UUID customerId);
    Optional<CustomerChannel> findByChannelTypeAndExternalUserId(String channelType, String externalUserId);
    Optional<CustomerChannel> findByCustomerIdAndChannelType(UUID customerId, String channelType);
}