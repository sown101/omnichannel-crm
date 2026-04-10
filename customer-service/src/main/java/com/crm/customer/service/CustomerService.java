package com.crm.customer.service;

import com.crm.customer.dto.CustomerDto;
import com.crm.customer.entity.Customer;
import com.crm.customer.entity.CustomerChannel;
import com.crm.customer.repository.CustomerChannelRepository;
import com.crm.customer.repository.CustomerRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.Optional; // Quan trọng nhất để hết lỗi Optional

@Service
@RequiredArgsConstructor
@Slf4j
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final CustomerChannelRepository channelRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final CustomerChannelRepository customerChannelRepository;

    @Transactional
    public CustomerDto.CustomerResponse createCustomer(CustomerDto.CreateCustomerRequest req) {
        // Check if customer exists by channel
        if (req.getChannelType() != null && req.getExternalUserId() != null) {
            var existingChannel = channelRepository.findByChannelTypeAndExternalUserId(
                req.getChannelType(), req.getExternalUserId());
            if (existingChannel.isPresent()) {
                return getCustomerById(existingChannel.get().getCustomerId());
            }
        }

        Customer customer = Customer.builder()
                .fullName(req.getFullName() != null ? req.getFullName() : "Guest")
                .email(req.getEmail())
                .phone(req.getPhone())
                .source(req.getSource() != null ? req.getSource() : "WEBCHAT")
                .build();
        customer = customerRepository.save(customer);

        if (req.getChannelType() != null && req.getExternalUserId() != null) {
            CustomerChannel channel = CustomerChannel.builder()
                    .customerId(customer.getId())
                    .channelType(req.getChannelType())
                    .externalUserId(req.getExternalUserId())
                    .externalUsername(req.getExternalUsername())
                    .externalEmail(req.getEmail())
                    .externalPhone(req.getPhone())
                    .build();
            channelRepository.save(channel);
        }

        try {
            kafkaTemplate.send("customer.created", customer.getId().toString(), toResponse(customer));
        } catch (Exception e) {
            log.warn("Failed to send kafka event: {}", e.getMessage());
        }

        return toResponse(customer);
    }

    public CustomerDto.CustomerResponse getCustomerById(UUID id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Customer not found: " + id));
        return toResponse(customer);
    }

    public Page<CustomerDto.CustomerResponse> getAllCustomers(int page, int size, String search) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Customer> customers;
        if (search != null && !search.isBlank()) {
            customers = customerRepository.search(search, pageRequest);
        } else {
            customers = customerRepository.findAll(pageRequest);
        }
        return customers.map(this::toResponse);
    }

    @Transactional
    public CustomerDto.CustomerResponse updateCustomer(UUID id, CustomerDto.UpdateCustomerRequest req) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Customer not found"));
        if (req.getFullName() != null) customer.setFullName(req.getFullName());
        if (req.getEmail() != null) customer.setEmail(req.getEmail());
        if (req.getPhone() != null) customer.setPhone(req.getPhone());
        if (req.getAvatarUrl() != null) customer.setAvatarUrl(req.getAvatarUrl());
        return toResponse(customerRepository.save(customer));
    }

    public CustomerDto.CustomerResponse findOrCreateByChannel(
            String channelType, String externalUserId, String name) {
        return channelRepository.findByChannelTypeAndExternalUserId(channelType, externalUserId)
                .map(ch -> getCustomerById(ch.getCustomerId()))
                .orElseGet(() -> {
                    String email = ("EMAIL".equals(channelType) && externalUserId.contains("@"))
                            ? externalUserId : null;

                    return createCustomer(CustomerDto.CreateCustomerRequest.builder()
                            .fullName(name != null ? name : "Guest " + externalUserId.substring(0, Math.min(8, externalUserId.length())))
                            .email(email)  // ← thêm dòng này
                            .channelType(channelType)
                            .externalUserId(externalUserId)
                            .externalUsername(name)
                            .source(channelType)
                            .build());
                });
    }

    private CustomerDto.CustomerResponse toResponse(Customer customer) {
        List<CustomerDto.ChannelInfo> channels = channelRepository.findByCustomerId(customer.getId())
                .stream()
                .map(ch -> CustomerDto.ChannelInfo.builder()
                        .id(ch.getId())
                        .channelType(ch.getChannelType())
                        .externalUserId(ch.getExternalUserId())
                        .externalUsername(ch.getExternalUsername())
                        .externalEmail(ch.getExternalEmail())
                        .externalPhone(ch.getExternalPhone())
                        .build())
                .collect(Collectors.toList());

        return CustomerDto.CustomerResponse.builder()
                .id(customer.getId())
                .fullName(customer.getFullName())
                .email(customer.getEmail())
                .phone(customer.getPhone())
                .avatarUrl(customer.getAvatarUrl())
                .source(customer.getSource())
                .channels(channels)
                .createdAt(customer.getCreatedAt())
                .updatedAt(customer.getUpdatedAt())
                .build();
    }

        /**
     * Link một channel mới vào customer đã tồn tại (merge by email)
     */
    @Transactional
    public void linkChannelToCustomer(UUID customerId, String channelType, String externalUserId, String externalUsername) {
        Optional<CustomerChannel> existing = customerChannelRepository
                .findByChannelTypeAndExternalUserId(channelType, externalUserId);

        if (existing.isPresent()) {
            // ← SỬA: nếu đang thuộc customer khác thì reassign, không bỏ qua
            if (!existing.get().getCustomerId().equals(customerId)) {
                existing.get().setCustomerId(customerId);
                customerChannelRepository.save(existing.get());
                log.info("Reassigned channel {} ({}) from {} to {}", channelType, externalUserId,
                        existing.get().getCustomerId(), customerId);
            }
            return;
        }

        CustomerChannel channel = CustomerChannel.builder()
                .customerId(customerId)
                .channelType(channelType)
                .externalUserId(externalUserId)
                .externalUsername(externalUsername)
                .build();
        customerChannelRepository.save(channel);
        log.info("Linked channel {} ({}) to customer {}", channelType, externalUserId, customerId);
    }

    /**
     * Tìm customer theo email
     */
    public Optional<Customer> findByEmail(String email) {
        return customerRepository.findByEmail(email);
    }

    /**
     * Merge 2 customer thành 1 (gộp tất cả channel vào customer chính)
     */
    @Transactional
    public void mergeCustomers(UUID primaryId, UUID secondaryId) {
        if (primaryId.equals(secondaryId)) return;

        // 1. Chuyển channels
        customerChannelRepository.findByCustomerId(secondaryId)
                .forEach(ch -> {
                    // Chỉ chuyển nếu primary chưa có channel đó
                    boolean exists = customerChannelRepository
                            .findByChannelTypeAndExternalUserId(ch.getChannelType(), ch.getExternalUserId())
                            .isPresent();
                    if (!exists) {
                        ch.setCustomerId(primaryId);
                        customerChannelRepository.save(ch);
                    } else {
                        customerChannelRepository.delete(ch);
                    }
                });

        // 2. Soft delete secondary
        customerRepository.findById(secondaryId).ifPresent(c -> {
            c.setStatus("MERGED");
            customerRepository.save(c);
        });

        log.info("Merged customer {} into {} (channels transferred, secondary soft-deleted)",
                secondaryId, primaryId);
    }

    @Transactional
    public void deleteCustomer(UUID id) {
        // Kiểm tra qua conversation-service và ticket-service
        // Đơn giản: chỉ cho xóa nếu customer không có conversation/ticket active
        // (Gọi API check hoặc soft-delete)

        // Soft delete thay vì hard delete
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Customer not found"));
        customer.setStatus("DELETED");  // thêm field status vào entity
        customerRepository.save(customer);

        // Ẩn channels
        List<CustomerChannel> channels = customerChannelRepository.findByCustomerId(id);
        customerChannelRepository.deleteAll(channels);

        log.info("Customer {} soft-deleted", id);
    }
}