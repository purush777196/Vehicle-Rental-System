package com.drivesphere.operations.repository;

import com.drivesphere.operations.model.InspectionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InspectionRepository extends JpaRepository<InspectionEntity, String> {
    List<InspectionEntity> findAllByOrderByCompletedAtDesc();
    List<InspectionEntity> findByBookingIdOrderByCompletedAtDesc(String bookingId);
}
