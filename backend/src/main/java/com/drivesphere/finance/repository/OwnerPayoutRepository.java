package com.drivesphere.finance.repository;

import com.drivesphere.finance.model.OwnerPayoutEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OwnerPayoutRepository extends JpaRepository<OwnerPayoutEntity, String> {
    List<OwnerPayoutEntity> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<OwnerPayoutEntity> findAllByOrderByCreatedAtDesc();
    Optional<OwnerPayoutEntity> findByBookingId(String bookingId);
}
