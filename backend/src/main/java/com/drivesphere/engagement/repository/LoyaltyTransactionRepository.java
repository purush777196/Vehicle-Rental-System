package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.LoyaltyTransactionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoyaltyTransactionRepository extends JpaRepository<LoyaltyTransactionEntity, String> {
    List<LoyaltyTransactionEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    boolean existsByCustomerIdAndBookingIdAndType(String customerId, String bookingId, String type);
}
