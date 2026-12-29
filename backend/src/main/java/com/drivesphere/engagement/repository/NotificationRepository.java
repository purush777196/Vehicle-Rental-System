package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.NotificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository extends JpaRepository<NotificationEntity, String> {
    List<NotificationEntity> findAllByOrderByCreatedAtDesc();
}
