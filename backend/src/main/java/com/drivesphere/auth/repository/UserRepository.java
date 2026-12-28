package com.drivesphere.auth.repository;

import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    Page<User> findByRole(Role role, Pageable pageable);
    Page<User> findByStatus(AccountStatus status, Pageable pageable);
    Page<User> findByRoleAndStatus(Role role, AccountStatus status, Pageable pageable);

    @Query("""
            SELECT u FROM User u
            WHERE (:role IS NULL OR u.role = :role)
              AND (:status IS NULL OR u.status = :status)
              AND (:search IS NULL OR LOWER(u.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<User> searchUsers(
            @Param("role") Role role,
            @Param("status") AccountStatus status,
            @Param("search") String search,
            Pageable pageable
    );
}
