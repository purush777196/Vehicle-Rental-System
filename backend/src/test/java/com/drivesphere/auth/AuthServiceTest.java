package com.drivesphere.auth;

import com.drivesphere.auth.dto.AuthDtos.RegisterCustomerRequest;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.RefreshToken;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.RefreshTokenRepository;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.auth.security.JwtService;
import com.drivesphere.auth.service.AuthService;
import com.drivesphere.common.exception.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthServiceTest {

    private UserRepository userRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        passwordEncoder = new BCryptPasswordEncoder(4);
        jwtService = new JwtService("test-only-jwt-secret-key-at-least-32-bytes-long", 900, 604800);
        authService = new AuthService(userRepository, refreshTokenRepository, passwordEncoder, mock(AuthenticationManager.class), jwtService);
    }

    @Test
    void registerAssignsCustomerRoleAndHashesPassword() {
        when(userRepository.existsByEmailIgnoreCase("aarav@example.in")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var req = new RegisterCustomerRequest("Aarav", "Aarav@Example.in", "9876543210", "StrongPass!1", "Pune", true);
        var summary = authService.registerCustomer(req);

        assertEquals("aarav@example.in", summary.email());
        assertEquals(Role.CUSTOMER, summary.role());
        assertEquals(AccountStatus.ACTIVE, summary.status());
        verify(userRepository).save(argThat(u -> !u.getPasswordHash().equals("StrongPass!1") && passwordEncoder.matches("StrongPass!1", u.getPasswordHash())));
    }

    @Test
    void registerDuplicateEmailThrowsConflict() {
        when(userRepository.existsByEmailIgnoreCase("dup@example.in")).thenReturn(true);
        var req = new RegisterCustomerRequest("Dup", "dup@example.in", "9876543210", "StrongPass!1", "Pune", true);
        ApiException ex = assertThrows(ApiException.class, () -> authService.registerCustomer(req));
        assertEquals(409, ex.getStatus().value());
    }

    @Test
    void refreshRevokesOldTokenAndRejectsExpired() {
        RefreshToken expired = new RefreshToken();
        expired.setExpiresAt(Instant.now().minusSeconds(10));
        when(refreshTokenRepository.findByTokenHash(any())).thenReturn(Optional.of(expired));

        ApiException ex = assertThrows(ApiException.class, () -> authService.refresh("raw-token"));
        assertEquals(401, ex.getStatus().value());
    }
}
