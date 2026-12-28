package com.drivesphere.auth.repository;

import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    Page<User> findByRole(Role role, Pageable pageable);
    Page<User> findByStatus(AccountStatus status, Pageable pageable);
    Page<User> findByRoleAndStatus(Role role, AccountStatus status, Pageable pageable);
}
