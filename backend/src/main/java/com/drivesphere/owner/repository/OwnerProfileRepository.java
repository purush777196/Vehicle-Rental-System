package com.drivesphere.owner.repository;

import com.drivesphere.owner.model.OwnerProfileEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OwnerProfileRepository extends JpaRepository<OwnerProfileEntity, String> {
    Optional<OwnerProfileEntity> findByUserId(UUID userId);
    Optional<OwnerProfileEntity> findByEmailIgnoreCase(String email);
}
