package com.drivesphere.maintenance.repository;

import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MaintenanceRecordRepository extends JpaRepository<MaintenanceRecordEntity, String> {
    List<MaintenanceRecordEntity> findAllByOrderByCreatedAtDesc();
    List<MaintenanceRecordEntity> findByVehicleIdOrderByCreatedAtDesc(String vehicleId);
}
