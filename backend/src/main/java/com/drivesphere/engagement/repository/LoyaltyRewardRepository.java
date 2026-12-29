package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.LoyaltyRewardEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoyaltyRewardRepository extends JpaRepository<LoyaltyRewardEntity, String> {
    List<LoyaltyRewardEntity> findByActiveTrueOrderByPointsCostAsc();
}
