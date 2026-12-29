package com.drivesphere.fleet.repository;

import com.drivesphere.fleet.model.FleetTransferEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FleetTransferRepository extends JpaRepository<FleetTransferEntity, String> {
    List<FleetTransferEntity> findAllByOrderByRequestedAtDesc();
}
