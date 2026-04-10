package com.crm.reporting.controller;

import com.crm.reporting.entity.ChannelMetric;
import com.crm.reporting.entity.DailyMetric;
import com.crm.reporting.repository.ChannelMetricRepository;
import com.crm.reporting.repository.DailyMetricRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.beans.factory.annotation.Value;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class ReportingController {

    private final DailyMetricRepository dailyRepo;
    private final ChannelMetricRepository channelRepo;
    private final WebClient.Builder webClientBuilder;

    @Value("${services.customer-url:http://localhost:8082}")
    private String customerUrl;

    @Value("${services.conversation-url:http://localhost:8083}")
    private String conversationUrl;

    @Value("${services.ticket-url:http://localhost:8085}")
    private String ticketUrl;

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard() {
        Map<String, Object> dashboard = new HashMap<>();

        // Get stats from other services
        try {
            Map customers = webClientBuilder.build().get()
                    .uri(customerUrl + "/api/customers?page=0&size=1")
                    .retrieve().bodyToMono(Map.class).block();
            dashboard.put("totalCustomers", customers != null ? customers.get("totalElements") : 0);
        } catch (Exception e) {
            dashboard.put("totalCustomers", 0);
        }

        try {
            Map conversations = webClientBuilder.build().get()
                    .uri(conversationUrl + "/api/conversations?page=0&size=1")
                    .retrieve().bodyToMono(Map.class).block();
            dashboard.put("totalConversations", conversations != null ? conversations.get("totalElements") : 0);
        } catch (Exception e) {
            dashboard.put("totalConversations", 0);
        }

        try {
            Map ticketStats = webClientBuilder.build().get()
                    .uri(ticketUrl + "/api/tickets/stats")
                    .retrieve().bodyToMono(Map.class).block();
            dashboard.put("ticketStats", ticketStats);
        } catch (Exception e) {
            dashboard.put("ticketStats", Map.of());
        }

        // Recent metrics
        dashboard.put("recentMetrics", dailyRepo.findTop30ByOrderByReportDateDesc());
        dashboard.put("channelMetrics", channelRepo.findTop50ByOrderByReportDateDesc());

        return ResponseEntity.ok(dashboard);
    }

    @GetMapping("/daily")
    public ResponseEntity<List<DailyMetric>> getDailyMetrics() {
        return ResponseEntity.ok(dailyRepo.findTop30ByOrderByReportDateDesc());
    }

    @GetMapping("/channels")
    public ResponseEntity<List<ChannelMetric>> getChannelMetrics() {
        return ResponseEntity.ok(channelRepo.findTop50ByOrderByReportDateDesc());
    }

    @PostMapping("/daily/snapshot")
    public ResponseEntity<DailyMetric> createSnapshot(@RequestBody DailyMetric metric) {
        metric.setReportDate(LocalDate.now());
        return ResponseEntity.ok(dailyRepo.save(metric));
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() {
        return ResponseEntity.ok("Reporting Service is running");
    }
}