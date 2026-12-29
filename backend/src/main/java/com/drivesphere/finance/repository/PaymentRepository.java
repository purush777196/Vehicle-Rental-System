package com.drivesphere.finance.repository;

import com.drivesphere.finance.model.PaymentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<PaymentEntity, String> {
    List<PaymentEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    List<PaymentEntity> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<PaymentEntity> findAllByOrderByCreatedAtDesc();
    Optional<PaymentEntity> findByIdempotencyKey(String idempotencyKey);
    List<PaymentEntity> findByBookingId(String bookingId);
}
