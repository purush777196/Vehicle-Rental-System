package com.drivesphere.customer.repository;

import com.drivesphere.customer.model.CustomerAddressEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CustomerAddressRepository extends JpaRepository<CustomerAddressEntity, String> {
    List<CustomerAddressEntity> findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(String customerId);
    Optional<CustomerAddressEntity> findByIdAndCustomerId(String id, String customerId);
}
