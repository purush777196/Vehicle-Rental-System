package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.VehicleViewHistoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VehicleViewHistoryRepository extends JpaRepository<VehicleViewHistoryEntity, String> {
    List<VehicleViewHistoryEntity> findByCustomerIdOrderByViewedAtDesc(String customerId);
    Optional<VehicleViewHistoryEntity> findByCustomerIdAndVehicleId(String customerId, String vehicleId);
    void deleteByCustomerId(String customerId);
}
