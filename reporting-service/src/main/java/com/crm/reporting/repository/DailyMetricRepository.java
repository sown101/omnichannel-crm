package com.crm.reporting.repository;

import com.crm.reporting.entity.ChannelMetric;
import com.crm.reporting.entity.DailyMetric;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DailyMetricRepository extends JpaRepository<DailyMetric, UUID> {
    Optional<DailyMetric> findByReportDate(LocalDate date);
    List<DailyMetric> findTop30ByOrderByReportDateDesc();
}