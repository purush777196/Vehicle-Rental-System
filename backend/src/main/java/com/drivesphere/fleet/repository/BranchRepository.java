package com.drivesphere.fleet.repository;

import com.drivesphere.fleet.model.BranchEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BranchRepository extends JpaRepository<BranchEntity, String> {}
