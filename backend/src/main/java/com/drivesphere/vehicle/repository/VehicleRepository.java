package com.drivesphere.vehicle.repository;

import com.drivesphere.vehicle.model.VehicleEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface VehicleRepository extends JpaRepository<VehicleEntity, String> {
    List<VehicleEntity> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    // Legacy registrations include separators. New writes use a compact unique key.
    @Query("select v.id from VehicleEntity v where upper(replace(replace(v.registrationNumber, '-', ''), ' ', '')) = :number")
    List<String> findIdsByRegistration(@Param("number") String number);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT v FROM VehicleEntity v WHERE v.id = :id")
    Optional<VehicleEntity> findByIdForUpdate(@Param("id") String id);
}
