package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.RedeemedRewardVoucherEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RedeemedRewardVoucherRepository extends JpaRepository<RedeemedRewardVoucherEntity, String> {
    List<RedeemedRewardVoucherEntity> findByCustomerIdOrderByRedeemedAtDesc(String customerId);
    Optional<RedeemedRewardVoucherEntity> findByVoucherCodeIgnoreCaseAndCustomerId(String voucherCode, String customerId);
}
