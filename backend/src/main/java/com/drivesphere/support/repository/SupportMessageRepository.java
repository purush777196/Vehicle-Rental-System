package com.drivesphere.support.repository;

import com.drivesphere.support.model.SupportMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupportMessageRepository extends JpaRepository<SupportMessageEntity, String> {
    List<SupportMessageEntity> findByTicketIdOrderByCreatedAtAsc(String ticketId);
}
