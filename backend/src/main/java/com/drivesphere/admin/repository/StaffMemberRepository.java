package com.drivesphere.admin.repository;

import com.drivesphere.admin.model.StaffMemberEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StaffMemberRepository extends JpaRepository<StaffMemberEntity, String> {
    Optional<StaffMemberEntity> findByUserId(UUID userId);
    Optional<StaffMemberEntity> findByEmailIgnoreCase(String email);
}
