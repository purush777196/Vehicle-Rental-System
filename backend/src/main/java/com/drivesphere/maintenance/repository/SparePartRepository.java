package com.drivesphere.maintenance.repository;

import com.drivesphere.maintenance.model.SparePartEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SparePartRepository extends JpaRepository<SparePartEntity, String> {}
