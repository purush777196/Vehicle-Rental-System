package com.drivesphere.admin.dto;

import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class UserAdminDtos {

    private UserAdminDtos() {}

    public record UpdateUserStatusRequest(
            @NotNull AccountStatus status,
            @NotBlank @Size(min = 3, max = 300) String reason
    ) {}

    public record UserAdminResponse(
            UUID id,
            String name,
            String email,
            String phone,
            String city,
            Role role,
            AccountStatus status,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static UserAdminResponse from(User user) {
            return new UserAdminResponse(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getPhone(),
                    user.getCity(),
                    user.getRole(),
                    user.getStatus(),
                    user.getCreatedAt(),
                    user.getUpdatedAt()
            );
        }
    }
}
