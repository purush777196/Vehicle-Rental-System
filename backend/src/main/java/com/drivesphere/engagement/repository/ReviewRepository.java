package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.ReviewEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReviewRepository extends JpaRepository<ReviewEntity, String> {
    List<ReviewEntity> findByVehicleIdOrderByCreatedAtDesc(String vehicleId);
    List<ReviewEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    boolean existsByBookingId(String bookingId);
}
