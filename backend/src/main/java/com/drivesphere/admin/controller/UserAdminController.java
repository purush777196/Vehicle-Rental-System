package com.drivesphere.admin.controller;

import com.drivesphere.admin.dto.UserAdminDtos.UpdateUserStatusRequest;
import com.drivesphere.admin.dto.UserAdminDtos.UserAdminResponse;
import com.drivesphere.admin.service.UserAdminService;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class UserAdminController {

    private final UserAdminService userAdminService;

    public UserAdminController(UserAdminService userAdminService) {
        this.userAdminService = userAdminService;
    }

    @GetMapping
    public Page<UserAdminResponse> listUsers(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        return userAdminService.listUsers(role, status, search, PageRequest.of(Math.max(page, 0), safeSize, Sort.by("createdAt").descending()));
    }

    @GetMapping("/{id}")
    public UserAdminResponse getUser(@PathVariable UUID id) {
        return userAdminService.getUser(id);
    }

    @PatchMapping("/{id}/status")
    public UserAdminResponse updateStatus(
            @AuthenticationPrincipal UserPrincipal actor,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserStatusRequest request
    ) {
        return userAdminService.updateStatus(actor, id, request);
    }
}
