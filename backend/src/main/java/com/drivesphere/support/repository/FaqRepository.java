package com.drivesphere.support.repository;

import com.drivesphere.support.model.FaqEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FaqRepository extends JpaRepository<FaqEntity, String> {
    List<FaqEntity> findByActiveTrueOrderBySortOrderAsc();
}
