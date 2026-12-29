package com.drivesphere.finance.repository;

import com.drivesphere.finance.model.InvoiceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<InvoiceEntity, String> {
    List<InvoiceEntity> findByCustomerIdOrderByIssuedAtDesc(String customerId);
    List<InvoiceEntity> findAllByOrderByIssuedAtDesc();
    Optional<InvoiceEntity> findByBookingId(String bookingId);
}
