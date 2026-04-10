package com.crm.reporting.repository;

import com.crm.reporting.entity.ChannelMetric;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Repository
public interface ChannelMetricRepository extends JpaRepository<ChannelMetric, UUID> {
    List<ChannelMetric> findByReportDate(LocalDate date);
    List<ChannelMetric> findTop50ByOrderByReportDateDesc();
}