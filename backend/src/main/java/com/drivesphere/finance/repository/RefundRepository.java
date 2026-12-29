package com.drivesphere.finance.repository;

import com.drivesphere.finance.model.RefundEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RefundRepository extends JpaRepository<RefundEntity, String> {
    List<RefundEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    List<RefundEntity> findAllByOrderByCreatedAtDesc();
}
