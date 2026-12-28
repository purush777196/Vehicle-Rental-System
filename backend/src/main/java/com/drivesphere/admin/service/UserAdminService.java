package com.drivesphere.admin.service;

import com.drivesphere.admin.dto.UserAdminDtos.UpdateUserStatusRequest;
import com.drivesphere.admin.dto.UserAdminDtos.UserAdminResponse;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.exception.ApiException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UserAdminService {

    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    public UserAdminService(UserRepository userRepository, AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public Page<UserAdminResponse> listUsers(Role role, AccountStatus status, String search, Pageable pageable) {
        String normalizedSearch = (search == null || search.isBlank()) ? null : search.trim();
        return userRepository.searchUsers(role, status, normalizedSearch, pageable)
                .map(UserAdminResponse::from);
    }

    @Transactional(readOnly = true)
    public UserAdminResponse getUser(UUID id) {
        return userRepository.findById(id)
                .map(UserAdminResponse::from)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
    }

    @Transactional
    public UserAdminResponse updateStatus(UserPrincipal actor, UUID targetId, UpdateUserStatusRequest request) {
        if (actor.id().equals(targetId) && request.status() != AccountStatus.ACTIVE) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot suspend or disable your own account");
        }
        User user = userRepository.findById(targetId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        AccountStatus previous = user.getStatus();
        user.setStatus(request.status());
        User saved = userRepository.save(user);

        auditLogService.record(
                actor,
                "USER_STATUS_CHANGED",
                "USER",
                targetId.toString(),
                "Status changed " + previous + " -> " + request.status() + " | reason: " + request.reason().trim()
        );
        return UserAdminResponse.from(saved);
    }
}
