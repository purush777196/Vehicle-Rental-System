package com.drivesphere.support.repository;

import com.drivesphere.support.model.SupportTicketEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupportTicketRepository extends JpaRepository<SupportTicketEntity, String> {
    List<SupportTicketEntity> findByCustomerIdOrderByUpdatedAtDesc(String customerId);
    List<SupportTicketEntity> findAllByOrderByUpdatedAtDesc();
}
