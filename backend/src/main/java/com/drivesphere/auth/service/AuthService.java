package com.drivesphere.auth.service;

import com.drivesphere.auth.dto.AuthDtos.*;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.PasswordResetToken;
import com.drivesphere.auth.model.RefreshToken;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.PasswordResetTokenRepository;
import com.drivesphere.auth.repository.RefreshTokenRepository;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.auth.security.JwtService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Service
public class AuthService {

    public record AuthResult(AuthResponse response, String rawRefreshToken) {}

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final CustomerProfileRepository customerProfileRepository;
    private final OwnerProfileRepository ownerProfileRepository;
    private final boolean seedEnabled;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService
    ) {
        this(userRepository, refreshTokenRepository, passwordEncoder, authenticationManager, jwtService, null, null, null, false);
    }

    @Autowired
    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService,
            PasswordResetTokenRepository passwordResetTokenRepository,
            CustomerProfileRepository customerProfileRepository,
            OwnerProfileRepository ownerProfileRepository,
            @Value("${app.seed.enabled:true}") boolean seedEnabled
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.customerProfileRepository = customerProfileRepository;
        this.ownerProfileRepository = ownerProfileRepository;
        this.seedEnabled = seedEnabled;
    }

    @Transactional(readOnly = true)
    public boolean isEmailAvailable(String email) {
        if (email == null || email.isBlank()) return false;
        return !userRepository.existsByEmailIgnoreCase(email.trim());
    }

    @Transactional
    public UserSummary registerCustomer(RegisterCustomerRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone().trim());
        user.setCity(request.city() == null ? null : request.city().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.CUSTOMER);
        user.setStatus(AccountStatus.ACTIVE);
        User saved = userRepository.save(user);

        if (customerProfileRepository != null && customerProfileRepository.findByEmailIgnoreCase(normalizedEmail).isEmpty()) {
            CustomerProfileEntity profile = new CustomerProfileEntity();
            profile.setId("cust-" + saved.getId().toString().substring(0, 8));
            profile.setUserId(saved.getId());
            profile.setName(saved.getName());
            profile.setEmail(saved.getEmail());
            profile.setPhone(saved.getPhone());
            profile.setCity(saved.getCity() != null ? saved.getCity() : "Bengaluru");
            profile.setState("Karnataka");
            profile.setJoinedDate(LocalDate.now().toString());
            profile.setVerificationStatus("NOT_SUBMITTED");
            customerProfileRepository.save(profile);
        }

        return UserSummary.from(saved);
    }

    @Transactional
    public UserSummary registerOwner(RegisterOwnerRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPhone(request.phone().trim());
        user.setCity(request.city() == null ? null : request.city().trim());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.VEHICLE_OWNER);
        user.setStatus(AccountStatus.ACTIVE);
        User saved = userRepository.save(user);

        if (ownerProfileRepository != null && ownerProfileRepository.findByEmailIgnoreCase(normalizedEmail).isEmpty()) {
            OwnerProfileEntity owner = new OwnerProfileEntity();
            owner.setId("own-" + saved.getId().toString().substring(0, 8));
            owner.setUserId(saved.getId());
            owner.setName(saved.getName());
            owner.setEmail(saved.getEmail());
            owner.setPhone(saved.getPhone());
            owner.setBusinessName(request.businessName().trim());
            owner.setCity(saved.getCity() != null ? saved.getCity() : "Bengaluru");
            owner.setState("Karnataka");
            owner.setVerificationStatus("PENDING");
            owner.setJoinedDate(LocalDate.now().toString());
            ownerProfileRepository.save(owner);
        }

        return UserSummary.from(saved);
    }

    @Transactional
    public AuthResult login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();
        User user = userRepository.findById(principal.id())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));
        return issueTokens(user);
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token missing");
        }
        Instant now = Instant.now();
        String hash = jwtService.hashToken(rawRefreshToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid refresh token"));
        if (!existing.isActive(now) || existing.getUser().getStatus() != AccountStatus.ACTIVE) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token expired or revoked");
        }
        existing.setRevokedAt(now);
        refreshTokenRepository.save(existing);
        return issueTokens(existing.getUser());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) return;
        String hash = jwtService.hashToken(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    @Transactional
    public ForgotPasswordResponse requestPasswordReset(ForgotPasswordRequest request) {
        String genericMsg = "If an account exists for that email, password reset instructions have been issued.";
        if (passwordResetTokenRepository == null) {
            return new ForgotPasswordResponse(genericMsg, null);
        }
        User user = userRepository.findByEmailIgnoreCase(request.email().trim().toLowerCase()).orElse(null);
        if (user == null || user.getStatus() != AccountStatus.ACTIVE) {
            return new ForgotPasswordResponse(genericMsg, null);
        }
        String rawToken = UUID.randomUUID().toString().replace("-", "");
        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setUser(user);
        resetToken.setTokenHash(jwtService.hashToken(rawToken));
        resetToken.setExpiresAt(Instant.now().plusSeconds(1800));
        passwordResetTokenRepository.save(resetToken);
        return new ForgotPasswordResponse(genericMsg, seedEnabled ? rawToken : null);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        if (passwordResetTokenRepository == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password reset is unavailable");
        }
        String hash = jwtService.hashToken(request.token().trim());
        PasswordResetToken token = passwordResetTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired reset token"));
        Instant now = Instant.now();
        if (!token.isValid(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired reset token");
        }
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        token.setUsedAt(now);
        passwordResetTokenRepository.save(token);
    }

    @Transactional(readOnly = true)
    public UserSummary getCurrentUser(UUID userId) {
        return userRepository.findById(userId)
                .map(UserSummary::from)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private AuthResult issueTokens(User user) {
        UserPrincipal principal = UserPrincipal.from(user);
        String accessToken = jwtService.generateAccessToken(principal);
        String rawRefreshToken = jwtService.generateRawRefreshToken();

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setTokenHash(jwtService.hashToken(rawRefreshToken));
        refreshToken.setExpiresAt(Instant.now().plusSeconds(jwtService.getRefreshTokenTtlSeconds()));
        refreshTokenRepository.save(refreshToken);

        return new AuthResult(
                new AuthResponse(UserSummary.from(user), accessToken, jwtService.getAccessTokenTtlSeconds()),
                rawRefreshToken
        );
    }
}
