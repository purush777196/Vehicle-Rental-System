package com.drivesphere.auth.dto;

import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import jakarta.validation.constraints.*;

import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record RegisterCustomerRequest(
            @NotBlank @Size(min = 2, max = 100) String name,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Pattern(regexp = "^(\\+91[\\s-]?)?[6-9]\\d{9}$", message = "Invalid Indian mobile number") String phone,
            @NotBlank @Size(min = 8, max = 128) String password,
            @Size(max = 80) String city,
            @AssertTrue(message = "Terms must be accepted") boolean acceptedTerms
    ) {}

    public record RegisterOwnerRequest(
            @NotBlank @Size(min = 2, max = 100) String name,
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Pattern(regexp = "^(\\+91[\\s-]?)?[6-9]\\d{9}$", message = "Invalid Indian mobile number") String phone,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotBlank @Size(min = 2, max = 140) String businessName,
            @Size(max = 80) String city,
            @AssertTrue(message = "Terms must be accepted") boolean acceptedTerms
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank @Email String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank String token,
            @NotBlank @Size(min = 8, max = 128) String newPassword
    ) {}

    public record ForgotPasswordResponse(
            String message,
            String devResetTokenPreview
    ) {}

    public record UserSummary(
            UUID id,
            String name,
            String email,
            String phone,
            String city,
            Role role,
            AccountStatus status
    ) {
        public static UserSummary from(User user) {
            return new UserSummary(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getPhone(),
                    user.getCity(),
                    user.getRole(),
                    user.getStatus()
            );
        }
    }

    public record AuthResponse(
            UserSummary user,
            String accessToken,
            long expiresInSeconds
    ) {}

    public record EmailAvailabilityResponse(boolean available) {}
}
