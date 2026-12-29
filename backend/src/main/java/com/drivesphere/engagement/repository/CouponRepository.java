package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.CouponEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CouponRepository extends JpaRepository<CouponEntity, String> {
    Optional<CouponEntity> findByCodeIgnoreCase(String code);
}
