package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.CouponUsageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CouponUsageRepository extends JpaRepository<CouponUsageEntity, String> {
    List<CouponUsageEntity> findByCustomerIdOrderByUsedAtDesc(String customerId);
    boolean existsByCustomerIdAndCouponCodeIgnoreCase(String customerId, String couponCode);
}
