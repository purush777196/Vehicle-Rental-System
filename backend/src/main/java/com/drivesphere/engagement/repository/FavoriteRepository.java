package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.FavoriteEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FavoriteRepository extends JpaRepository<FavoriteEntity, FavoriteEntity.FavoriteId> {
    List<FavoriteEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    void deleteByCustomerIdAndVehicleId(String customerId, String vehicleId);
}
