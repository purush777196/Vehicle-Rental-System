package com.drivesphere.customer.repository;

import com.drivesphere.customer.model.CustomerProfileEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CustomerProfileRepository extends JpaRepository<CustomerProfileEntity, String> {
    Optional<CustomerProfileEntity> findByUserId(UUID userId);
    Optional<CustomerProfileEntity> findByEmailIgnoreCase(String email);
}
