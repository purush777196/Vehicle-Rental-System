package com.drivesphere.admin.controller;

import com.drivesphere.admin.model.StaffMemberEntity;
import com.drivesphere.admin.model.SystemSettingEntity;
import com.drivesphere.admin.repository.AuditLogRepository;
import com.drivesphere.admin.repository.StaffMemberRepository;
import com.drivesphere.admin.repository.SystemSettingRepository;
import com.drivesphere.admin.service.AuditLogService;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.dto.DomainDtos.*;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.engagement.model.CouponEntity;
import com.drivesphere.engagement.model.NotificationEntity;
import com.drivesphere.engagement.repository.CouponRepository;
import com.drivesphere.engagement.repository.NotificationRepository;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminPlatformController {

    private final StaffMemberRepository staffRepo;
    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogRepository auditRepo;
    private final AuditLogService auditService;
    private final SystemSettingRepository settingRepo;
    private final CouponRepository couponRepo;
    private final CustomerProfileRepository customerRepo;
    private final OwnerProfileRepository ownerRepo;
    private final VehicleRepository vehicleRepo;
    private final NotificationRepository notificationRepo;
    private final DomainMapper mapper;

    public AdminPlatformController(
            StaffMemberRepository staffRepo,
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            AuditLogRepository auditRepo,
            AuditLogService auditService,
            SystemSettingRepository settingRepo,
            CouponRepository couponRepo,
            CustomerProfileRepository customerRepo,
            OwnerProfileRepository ownerRepo,
            VehicleRepository vehicleRepo,
            NotificationRepository notificationRepo,
            DomainMapper mapper
    ) {
        this.staffRepo = staffRepo;
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.auditRepo = auditRepo;
        this.auditService = auditService;
        this.settingRepo = settingRepo;
        this.couponRepo = couponRepo;
        this.customerRepo = customerRepo;
        this.ownerRepo = ownerRepo;
        this.vehicleRepo = vehicleRepo;
        this.notificationRepo = notificationRepo;
        this.mapper = mapper;
    }

    @GetMapping("/staff")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'FLEET_MANAGER', 'OPERATIONS_STAFF')")
    public List<StaffMemberDto> listStaff() {
        return staffRepo.findAll().stream().map(mapper::toStaffDto).toList();
    }

    @PostMapping("/staff")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public StaffMemberDto provisionStaff(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String name = body.getOrDefault("name", "").trim();
        String phone = body.getOrDefault("phone", "").trim();
        String password = body.getOrDefault("password", "");
        Role role = Role.valueOf(body.getOrDefault("role", "OPERATIONS_STAFF").toUpperCase());

        if (email.isBlank() || name.isBlank() || password.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Name, email, and password (min 8 chars) are required");
        }
        if (userRepo.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "Account already exists for " + email);
        }

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPhone(phone.isBlank() ? "+91 98450 99999" : phone);
        user.setCity(body.getOrDefault("city", "Bengaluru"));
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(role);
        user.setStatus(AccountStatus.ACTIVE);
        User savedUser = userRepo.save(user);

        StaffMemberEntity staff = new StaffMemberEntity();
        staff.setId("staff-" + UUID.randomUUID().toString().substring(0, 6));
        staff.setUserId(savedUser.getId());
        staff.setName(name);
        staff.setEmail(email);
        staff.setPhone(user.getPhone());
        staff.setRole(role.name());
        staff.setBranchId(body.getOrDefault("branchId", "br-blr"));
        staff.setBranchName(body.getOrDefault("branchName", "Indiranagar Hub"));
        staff.setDepartment(body.getOrDefault("department", role.name()));
        staff.setJoinedDate(LocalDate.now().toString());
        staff.setStatus("ACTIVE");
        StaffMemberEntity savedStaff = staffRepo.save(staff);

        auditService.record(actor, "STAFF_PROVISIONED", "STAFF", savedStaff.getId(),
                "Provisioned " + email + " as " + role.name());
        return mapper.toStaffDto(savedStaff);
    }

    @GetMapping("/vehicles")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<VehicleDto> listAllVehiclesForAdmin() {
        return vehicleRepo.findAll().stream().map(mapper::toVehicleDto).toList();
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<AuditLogDto> listAuditLogs() {
        return auditRepo.findAll().stream()
                .sorted(Comparator.comparing(com.drivesphere.admin.model.AuditLog::getCreatedAt).reversed())
                .map(mapper::toAuditDto)
                .toList();
    }

    @GetMapping("/settings")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public Map<String, String> getSettings() {
        Map<String, String> res = new LinkedHashMap<>();
        settingRepo.findAll().forEach(s -> res.put(s.getSettingKey(), s.getSettingValue()));
        res.putIfAbsent("PLATFORM_COMMISSION_PERCENT", "15");
        res.putIfAbsent("TAX_RATE_PERCENT", "18");
        return res;
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public Map<String, String> updateSettings(
            @RequestBody Map<String, String> updates,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        updates.forEach((key, val) -> {
            SystemSettingEntity s = settingRepo.findById(key).orElseGet(SystemSettingEntity::new);
            s.setSettingKey(key);
            s.setSettingValue(String.valueOf(val));
            s.setUpdatedBy(actor.email());
            settingRepo.save(s);
        });
        auditService.record(actor, "SYSTEM_SETTINGS_UPDATED", "SETTINGS", "GLOBAL",
                "Updated keys: " + String.join(", ", updates.keySet()));
        return getSettings();
    }

    @GetMapping("/coupons")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<CouponDto> listCouponsAdmin() {
        return couponRepo.findAll().stream().map(mapper::toCouponDto).toList();
    }

    @PostMapping("/coupons")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public CouponDto createCoupon(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal actor) {
        String code = String.valueOf(body.getOrDefault("code", "")).trim().toUpperCase();
        if (code.isBlank() || couponRepo.findByCodeIgnoreCase(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Coupon code is blank or already exists");
        }
        CouponEntity c = new CouponEntity();
        c.setId("cpn-" + UUID.randomUUID().toString().substring(0, 6));
        c.setCode(code);
        c.setDescription(String.valueOf(body.getOrDefault("description", "Promotional offer")));
        c.setDiscountType(String.valueOf(body.getOrDefault("discountType", "PERCENT")).toUpperCase());
        c.setDiscountValue(new BigDecimal(String.valueOf(body.getOrDefault("discountValue", "10"))));
        c.setMaxDiscount(new BigDecimal(String.valueOf(body.getOrDefault("maxDiscount", "1500"))));
        c.setMinOrderAmount(new BigDecimal(String.valueOf(body.getOrDefault("minOrderAmount", "1000"))));
        c.setValidFrom(String.valueOf(body.getOrDefault("validFrom", LocalDate.now().toString())));
        c.setValidUntil(String.valueOf(body.getOrDefault("validUntil", "2027-12-31")));
        c.setUsageLimit(Integer.parseInt(String.valueOf(body.getOrDefault("usageLimit", 500))));
        c.setActive(true);
        CouponEntity saved = couponRepo.save(c);
        auditService.record(actor, "COUPON_CREATED", "COUPON", code, "Created coupon " + code);
        return mapper.toCouponDto(saved);
    }

    @PatchMapping("/coupons/{code}/toggle")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public CouponDto toggleCoupon(@PathVariable String code, @AuthenticationPrincipal UserPrincipal actor) {
        CouponEntity c = couponRepo.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Coupon not found"));
        c.setActive(!c.isActive());
        auditService.record(actor, "COUPON_TOGGLED", "COUPON", code, "Active=" + c.isActive());
        return mapper.toCouponDto(couponRepo.save(c));
    }

    @PatchMapping("/customers/{id}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public CustomerProfileDto updateCustomerStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        CustomerProfileEntity c = customerRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Customer not found"));
        String status = body.getOrDefault("status", "ACTIVE").toUpperCase();
        c.setStatus(status);
        CustomerProfileEntity saved = customerRepo.save(c);
        if (c.getUserId() != null) {
            userRepo.findById(c.getUserId()).ifPresent(u -> {
                u.setStatus("SUSPENDED".equals(status) ? AccountStatus.SUSPENDED : AccountStatus.ACTIVE);
                userRepo.save(u);
            });
        }
        auditService.record(actor, "CUSTOMER_STATUS_" + status, "CUSTOMER", id, "Customer status set to " + status);
        return mapper.toCustomerDto(saved);
    }

    @PatchMapping("/owners/{id}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public VehicleOwnerDto updateOwnerStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        OwnerProfileEntity o = ownerRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Owner not found"));
        String status = body.getOrDefault("status", "ACTIVE").toUpperCase();
        OwnerProfileEntity saved = ownerRepo.save(o);
        if (o.getUserId() != null) {
            userRepo.findById(o.getUserId()).ifPresent(u -> {
                u.setStatus("SUSPENDED".equals(status) ? AccountStatus.SUSPENDED : AccountStatus.ACTIVE);
                userRepo.save(u);
            });
        }
        auditService.record(actor, "OWNER_STATUS_" + status, "OWNER", id, "Owner status set to " + status);
        return mapper.toOwnerDto(saved);
    }

    @PatchMapping("/customers/{id}/verify")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'OPERATIONS_STAFF')")
    @Transactional
    public CustomerProfileDto verifyCustomer(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        CustomerProfileEntity c = customerRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Customer not found"));
        String status = body.getOrDefault("verificationStatus", "VERIFIED").toUpperCase();
        c.setVerificationStatus(status);
        c.setVerificationReviewedAt(LocalDate.now().toString());
        c.setVerificationRejectionReason(body.get("reason"));
        CustomerProfileEntity saved = customerRepo.save(c);

        pushNotification(c.getId(), "CUSTOMER", "KYC Verification " + status,
                "Your driving licence & profile verification is now " + status + ".", "SYSTEM", "/customer/profile");
        auditService.record(actor, "CUSTOMER_VERIFICATION_" + status, "CUSTOMER", id,
                body.getOrDefault("reason", "Verification updated to " + status));
        return mapper.toCustomerDto(saved);
    }

    @PatchMapping("/owners/{id}/verify")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public VehicleOwnerDto verifyOwner(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        OwnerProfileEntity o = ownerRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Owner not found"));
        String status = body.get("verificationStatus");
        if (!"VERIFIED".equals(status) && !"REJECTED".equals(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Specify VERIFIED or REJECTED");
        }
        o.setVerificationStatus(status);
        o.setVerificationRejectionReason("REJECTED".equals(status) ? body.get("reason") : null);
        if (o.getOnboardingJson() != null && !o.getOnboardingJson().isBlank()) {
            try {
                com.fasterxml.jackson.databind.ObjectMapper om = new com.fasterxml.jackson.databind.ObjectMapper();
                Map<String, Object> ob = om.readValue(o.getOnboardingJson(), new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
                ob.put("status", "VERIFIED".equals(status) ? "APPROVED" : ("REJECTED".equals(status) ? "REJECTED" : "SUBMITTED"));
                o.setOnboardingJson(om.writeValueAsString(ob));
            } catch (Exception ignored) {
                // Keep existing onboarding payload if non-JSON
            }
        }
        OwnerProfileEntity saved = ownerRepo.save(o);

        pushNotification(o.getId(), "VEHICLE_OWNER", "Owner Verification " + status,
                "Your partner verification status is now " + status + ".", "SYSTEM", "/owner/verification");
        auditService.record(actor, "OWNER_VERIFICATION_" + status, "OWNER", id,
                body.getOrDefault("reason", "Verification updated to " + status));
        return mapper.toOwnerDto(saved);
    }

    @PatchMapping("/vehicles/{id}/approval")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Transactional
    public VehicleDto approveVehicle(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal actor
    ) {
        VehicleEntity v = vehicleRepo.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        String approvalStatus = body.get("approvalStatus");
        if (!"APPROVED".equals(approvalStatus) && !"REJECTED".equals(approvalStatus)
                && !"UNDER_REVIEW".equals(approvalStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Specify UNDER_REVIEW, APPROVED or REJECTED");
        }
        String reason = body.get("reason");
        if ("REJECTED".equals(approvalStatus) && (reason == null || reason.isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A rejection reason is required");
        }
        v.setApprovalStatus(approvalStatus);
        v.setApprovalReviewedAt("UNDER_REVIEW".equals(approvalStatus) ? null : LocalDate.now().toString());
        v.setApprovalRejectionReason("REJECTED".equals(approvalStatus) ? reason.trim() : null);
        v.setStatus(switch (approvalStatus) {
            case "APPROVED" -> "AVAILABLE";
            case "REJECTED" -> "INACTIVE";
            default -> "PENDING_APPROVAL";
        });
        VehicleEntity saved = vehicleRepo.save(v);

        pushNotification(v.getOwnerId(), "VEHICLE_OWNER", "Vehicle " + approvalStatus + ": " + v.getName(),
                v.getName() + " approval status updated to " + approvalStatus + ".", "SYSTEM", "/owner/vehicles");
        auditService.record(actor, "VEHICLE_" + approvalStatus, "VEHICLE", id,
                reason == null ? "Approval status updated to " + approvalStatus : reason);
        return mapper.toVehicleDto(saved);
    }

    private void pushNotification(String userId, String role, String title, String message, String category, String actionPath) {
        NotificationEntity n = new NotificationEntity();
        n.setId("notif-" + UUID.randomUUID().toString().substring(0, 8));
        n.setUserId(userId);
        n.setTargetRole(role);
        n.setTitle(title);
        n.setMessage(message);
        n.setCategory(category);
        n.setActionPath(actionPath);
        notificationRepo.save(n);
    }
}
