package com.crm.customer.controller;

import com.crm.customer.dto.CustomerDto;
import com.crm.customer.repository.CustomerChannelRepository;
import com.crm.customer.service.CustomerService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;
import com.crm.customer.repository.CustomerChannelRepository;
import java.util.Map;      // Để hết lỗi Map
import java.util.Optional; // Dự phòng cho các hàm dùng Optional

@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CustomerController {

    private final CustomerService customerService;
    private final CustomerChannelRepository customerChannelRepository;

    @PostMapping
    public ResponseEntity<CustomerDto.CustomerResponse> createCustomer(
            @RequestBody CustomerDto.CreateCustomerRequest req) {
        return ResponseEntity.ok(customerService.createCustomer(req));
    }

    @GetMapping("/{id}")
    public ResponseEntity<CustomerDto.CustomerResponse> getCustomer(@PathVariable UUID id) {
        return ResponseEntity.ok(customerService.getCustomerById(id));
    }

    @GetMapping
    public ResponseEntity<Page<CustomerDto.CustomerResponse>> getAllCustomers(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(customerService.getAllCustomers(page, size, search));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CustomerDto.CustomerResponse> updateCustomer(
            @PathVariable UUID id,
            @RequestBody CustomerDto.UpdateCustomerRequest req) {
        return ResponseEntity.ok(customerService.updateCustomer(id, req));
    }

    @GetMapping("/channel/{channelType}/{externalUserId}")
    public ResponseEntity<CustomerDto.CustomerResponse> findOrCreate(
            @PathVariable String channelType,
            @PathVariable String externalUserId,
            @RequestParam(required = false) String name) {
        return ResponseEntity.ok(customerService.findOrCreateByChannel(channelType, externalUserId, name));
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Customer Service is running");
    }

    @GetMapping("/{id}/channel/{channelType}")
    public ResponseEntity<?> getCustomerChannel(
            @PathVariable UUID id,
            @PathVariable String channelType) {
        return customerChannelRepository
                .findByCustomerIdAndChannelType(id, channelType)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
        // Link channel vào customer đã có
    @PostMapping("/{id}/link-channel")
    public ResponseEntity<?> linkChannel(
            @PathVariable UUID id,
            @RequestBody Map<String, String> req) {
        customerService.linkChannelToCustomer(
            id,
            req.get("channelType"),
            req.get("externalUserId"),
            req.get("externalUsername")
        );
        return ResponseEntity.ok(Map.of("status", "linked"));
    }

    // Tìm customer theo email
    @GetMapping("/by-email")
    public ResponseEntity<?> findByEmail(@RequestParam String email) {
        return customerService.findByEmail(email)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Merge 2 customer
    @PostMapping("/{id}/merge/{otherId}")
    public ResponseEntity<?> mergeCustomers(
            @PathVariable UUID id,
            @PathVariable UUID otherId) {
        customerService.mergeCustomers(id, otherId);
        return ResponseEntity.ok(Map.of("status", "merged", "primaryId", id));
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteCustomer(@PathVariable UUID id) {
        customerService.deleteCustomer(id);
        return ResponseEntity.ok(Map.of("status", "deleted", "id", id));
    }
}