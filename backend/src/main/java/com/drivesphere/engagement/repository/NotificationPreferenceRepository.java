package com.drivesphere.engagement.repository;

import com.drivesphere.engagement.model.NotificationPreferenceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreferenceEntity, String> {}
