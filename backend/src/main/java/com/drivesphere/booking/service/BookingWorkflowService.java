package com.drivesphere.booking.service;

import com.drivesphere.admin.service.AuditLogService;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.booking.service.PricingService.PriceCalculationRequest;
import com.drivesphere.booking.service.PricingService.PriceCalculationResponse;
import com.drivesphere.common.dto.DomainDtos.BookingDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.engagement.model.*;
import com.drivesphere.engagement.repository.*;
import com.drivesphere.finance.model.RefundEntity;
import com.drivesphere.finance.repository.RefundRepository;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import com.drivesphere.vehicle.service.VehicleCatalogService;
import com.drivesphere.vehicle.service.VehicleCatalogService.AvailabilityCheckResponse;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.Year;
import java.util.*;

@Service
public class BookingWorkflowService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private static final Map<String, Set<String>> VALID_TRANSITIONS = Map.ofEntries(
            Map.entry("PENDING", Set.of("CONFIRMED", "REJECTED", "CANCELLED")),
            Map.entry("CONFIRMED", Set.of("READY_FOR_PICKUP", "CANCELLED", "NO_SHOW")),
            Map.entry("READY_FOR_PICKUP", Set.of("ACTIVE", "CANCELLED", "NO_SHOW")),
            Map.entry("ACTIVE", Set.of("RETURN_PENDING")),
            Map.entry("RETURN_PENDING", Set.of("COMPLETED")),
            Map.entry("COMPLETED", Set.of()),
            Map.entry("CANCELLED", Set.of()),
            Map.entry("REJECTED", Set.of()),
            Map.entry("NO_SHOW", Set.of())
    );

    private final BookingRepository bookingRepo;
    private final VehicleRepository vehicleRepo;
    private final VehicleCatalogService catalogService;
    private final PricingService pricingService;
    private final CustomerProfileRepository customerRepo;
    private final OwnerProfileRepository ownerRepo;
    private final CouponRepository couponRepo;
    private final CouponUsageRepository couponUsageRepo;
    private final RedeemedRewardVoucherRepository voucherRepo;
    private final LoyaltyTransactionRepository loyaltyTxRepo;
    private final RefundRepository refundRepo;
    private final NotificationRepository notificationRepo;
    private final IdentityService identityService;
    private final AuditLogService auditLogService;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public BookingWorkflowService(
            BookingRepository bookingRepo,
            VehicleRepository vehicleRepo,
            VehicleCatalogService catalogService,
            PricingService pricingService,
            CustomerProfileRepository customerRepo,
            OwnerProfileRepository ownerRepo,
            CouponRepository couponRepo,
            CouponUsageRepository couponUsageRepo,
            RedeemedRewardVoucherRepository voucherRepo,
            LoyaltyTransactionRepository loyaltyTxRepo,
            RefundRepository refundRepo,
            NotificationRepository notificationRepo,
            IdentityService identityService,
            AuditLogService auditLogService,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.bookingRepo = bookingRepo;
        this.vehicleRepo = vehicleRepo;
        this.catalogService = catalogService;
        this.pricingService = pricingService;
        this.customerRepo = customerRepo;
        this.ownerRepo = ownerRepo;
        this.couponRepo = couponRepo;
        this.couponUsageRepo = couponUsageRepo;
        this.voucherRepo = voucherRepo;
        this.loyaltyTxRepo = loyaltyTxRepo;
        this.refundRepo = refundRepo;
        this.notificationRepo = notificationRepo;
        this.identityService = identityService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @Transactional(readOnly = true)
    public List<BookingDto> listAuthorizedBookings(UserPrincipal principal) {
        List<BookingEntity> rows;
        if (principal.role() == Role.CUSTOMER) {
            rows = bookingRepo.findByCustomerIdOrderByCreatedAtDesc(identityService.resolveCustomerId(principal));
        } else if (principal.role() == Role.VEHICLE_OWNER) {
            rows = bookingRepo.findByOwnerIdOrderByCreatedAtDesc(identityService.resolveOwnerId(principal));
        } else {
            rows = bookingRepo.findAllByOrderByCreatedAtDesc();
        }
        return rows.stream().map(mapper::toBookingDto).toList();
    }

    @Transactional(readOnly = true)
    public List<BookingDto> listMyCustomerBookings(UserPrincipal principal) {
        String customerId = identityService.resolveCustomerId(principal);
        return bookingRepo.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(mapper::toBookingDto).toList();
    }

    @Transactional(readOnly = true)
    public BookingDto getBookingAuthorized(String bookingId, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceReadAccess(b, principal);
        return mapper.toBookingDto(b);
    }

    @Transactional
    public BookingDto createBooking(Map<String, Object> req, UserPrincipal principal) {
        String vehicleId = String.valueOf(req.getOrDefault("vehicleId", "")).trim();
        if (vehicleId.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "vehicleId is required");

        // Pessimistic row lock prevents concurrent overlapping bookings on the same vehicle
        VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));

        Instant pickup = parseInstant(String.valueOf(req.getOrDefault("pickupDate", "")));
        Instant ret = parseInstant(String.valueOf(req.getOrDefault("returnDate", "")));
        if (pickup == null || ret == null || !ret.isAfter(pickup)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Return date/time must be after pickup date/time");
        }

        AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, pickup, ret, null);
        if (!avail.available()) {
            throw new ApiException(HttpStatus.CONFLICT, avail.reason());
        }

        CustomerProfileEntity customer;
        if (principal.role() == Role.CUSTOMER) {
            customer = identityService.requireCustomerProfile(principal);
        } else {
            String targetCustId = String.valueOf(req.getOrDefault("customerId", "")).trim();
            customer = customerRepo.findById(targetCustId)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Valid customerId is required"));
        }

        if ("SUSPENDED".equalsIgnoreCase(customer.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Suspended customer accounts cannot create bookings");
        }

        String durationType = String.valueOf(req.getOrDefault("durationType", "DAILY")).toUpperCase();
        String insurancePlan = String.valueOf(req.getOrDefault("insurancePlan", "BASIC")).toUpperCase();
        @SuppressWarnings("unchecked")
        List<String> addons = req.get("addons") instanceof List<?> list
                ? list.stream().map(String::valueOf).toList() : List.of();
        Map<String, Integer> addonQuantities = new LinkedHashMap<>();
        if (req.get("addonQuantities") instanceof Map<?, ?> rawMap) {
            rawMap.forEach((k, v) -> addonQuantities.put(String.valueOf(k), Integer.parseInt(String.valueOf(v))));
        }
        boolean additionalDriver = Boolean.parseBoolean(String.valueOf(req.getOrDefault("additionalDriver", false)));
        String couponCode = req.get("couponCode") == null ? null : String.valueOf(req.get("couponCode")).trim().toUpperCase();
        String rewardVoucherCode = req.get("rewardVoucherCode") == null ? null : String.valueOf(req.get("rewardVoucherCode")).trim().toUpperCase();

        BigDecimal voucherDiscount = BigDecimal.ZERO;
        RedeemedRewardVoucherEntity usedVoucher = null;
        if (rewardVoucherCode != null && !rewardVoucherCode.isBlank()) {
            usedVoucher = voucherRepo.findByVoucherCodeIgnoreCaseAndCustomerId(rewardVoucherCode, customer.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Reward voucher not found for your account"));
            if (!"AVAILABLE".equalsIgnoreCase(usedVoucher.getStatus())) {
                throw new ApiException(HttpStatus.CONFLICT, "Reward voucher has already been used");
            }
            if ("FLAT".equalsIgnoreCase(usedVoucher.getDiscountType())) {
                voucherDiscount = usedVoucher.getDiscountValue();
            } else {
                voucherDiscount = usedVoucher.getMaxDiscount();
            }
        }

        PriceCalculationResponse quote = pricingService.calculate(new PriceCalculationRequest(
                vehicle.getId(),
                pickup.toString(),
                ret.toString(),
                durationType,
                addons,
                addonQuantities,
                additionalDriver,
                insurancePlan,
                BigDecimal.ZERO,
                voucherDiscount,
                couponCode
        ));
        if (!quote.validDates()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid booking dates");
        }

        String bookingId = "bkg-" + UUID.randomUUID().toString().substring(0, 8);
        String refCode = generateUniqueReference();
        String otp = String.valueOf(1000 + RANDOM.nextInt(9000));
        Instant now = Instant.now();

        BookingEntity b = new BookingEntity();
        b.setId(bookingId);
        b.setReferenceCode(refCode);
        b.setVehicleId(vehicle.getId());
        b.setVehicleName(vehicle.getName());
        b.setVehicleCategory(vehicle.getCategory());
        b.setVehicleRegistration(vehicle.getRegistrationNumber());
        b.setCustomerId(customer.getId());
        b.setCustomerName(customer.getName());
        b.setCustomerPhone(customer.getPhone());
        b.setOwnerId(vehicle.getOwnerId());
        b.setBranchId(vehicle.getBranchId());
        b.setPickupLocation(String.valueOf(req.getOrDefault("pickupLocation", vehicle.getLocationName())));
        b.setReturnLocation(String.valueOf(req.getOrDefault("returnLocation", vehicle.getLocationName())));
        b.setPickupAddress(req.get("pickupAddress") == null ? null : String.valueOf(req.get("pickupAddress")));
        b.setReturnAddress(req.get("returnAddress") == null ? null : String.valueOf(req.get("returnAddress")));
        b.setPickupAddressLabel(req.get("pickupAddressLabel") == null ? null : String.valueOf(req.get("pickupAddressLabel")));
        b.setReturnAddressLabel(req.get("returnAddressLabel") == null ? null : String.valueOf(req.get("returnAddressLabel")));
        b.setPickupDate(pickup);
        b.setReturnDate(ret);
        b.setDurationType(durationType);
        b.setDurationUnits(quote.durationUnits());
        b.setStatus("PENDING");
        b.setPaymentStatus("PENDING");
        b.setAddonsJson(jsonHelper.toJson(addons));
        b.setAddonQuantitiesJson(jsonHelper.toJson(addonQuantities));
        b.setAdditionalDriver(additionalDriver);
        b.setAdditionalDriverName(req.get("additionalDriverName") == null ? null : String.valueOf(req.get("additionalDriverName")));
        b.setInsurancePlan(insurancePlan);
        b.setBaseAmount(quote.baseAmount());
        b.setAddonsAmount(quote.addonsAmount());
        b.setInsuranceAmount(quote.insuranceAmount());
        b.setDiscountAmount(quote.discountAmount());
        b.setTaxAmount(quote.taxAmount());
        b.setSecurityDeposit(quote.securityDeposit());
        b.setTotalAmount(quote.totalPayable());
        b.setCouponCode(couponCode != null && !couponCode.isBlank() ? couponCode : null);
        b.setRewardVoucherCode(rewardVoucherCode != null && !rewardVoucherCode.isBlank() ? rewardVoucherCode : null);
        b.setOtpCode(otp);
        b.setNotes(req.get("notes") == null ? null : String.valueOf(req.get("notes")));

        List<Map<String, Object>> timeline = List.of(Map.of(
                "status", "PENDING",
                "timestamp", now.toString(),
                "actor", principal.name(),
                "note", "Booking request submitted (Total ₹" + quote.totalPayable() + ")"
        ));
        b.setTimelineJson(jsonHelper.toJson(timeline));
        BookingEntity saved = bookingRepo.save(b);

        // Record coupon usage atomically
        if (couponCode != null && !couponCode.isBlank()) {
            couponRepo.findByCodeIgnoreCase(couponCode).ifPresent(coupon -> {
                if (coupon.isActive() && coupon.getUsageCount() < coupon.getUsageLimit()) {
                    coupon.setUsageCount(coupon.getUsageCount() + 1);
                    couponRepo.save(coupon);
                    CouponUsageEntity usage = new CouponUsageEntity();
                    usage.setId("cu-" + UUID.randomUUID().toString().substring(0, 8));
                    usage.setCouponId(coupon.getId());
                    usage.setCouponCode(coupon.getCode());
                    usage.setCustomerId(customer.getId());
                    usage.setBookingId(saved.getId());
                    usage.setBookingRef(saved.getReferenceCode());
                    usage.setDiscountAmount(quote.discountAmount());
                    couponUsageRepo.save(usage);
                }
            });
        }

        if (usedVoucher != null) {
            usedVoucher.setStatus("USED");
            usedVoucher.setUsedBookingId(saved.getId());
            usedVoucher.setUsedBookingRef(saved.getReferenceCode());
            usedVoucher.setUsedAt(now);
            voucherRepo.save(usedVoucher);
        }

        customer.setTotalBookings(customer.getTotalBookings() + 1);
        customerRepo.save(customer);

        pushNotification(customer.getId(), "CUSTOMER", "Booking Submitted: " + refCode,
                "Your request for " + vehicle.getName() + " is awaiting owner/manager confirmation.",
                "BOOKING", "/customer/bookings");
        pushNotification(vehicle.getOwnerId(), "VEHICLE_OWNER", "New Booking Request: " + refCode,
                customer.getName() + " requested " + vehicle.getName() + ".",
                "BOOKING", "/owner/bookings");
        pushNotification(null, "BOOKING_MANAGER", "New Pending Reservation: " + refCode,
                vehicle.getName() + " booked by " + customer.getName() + ".",
                "BOOKING", "/booking-manager/reservations");

        return mapper.toBookingDto(saved);
    }

    @Transactional
    public BookingDto transitionStatus(String bookingId, String nextStatus, String note, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceApprovalOrStaffAccess(b, principal, nextStatus);

        String targetStatus = nextStatus.trim().toUpperCase();
        Set<String> allowed = VALID_TRANSITIONS.getOrDefault(b.getStatus(), Set.of());
        if (!allowed.contains(targetStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Invalid booking status transition: " + b.getStatus() + " -> " + targetStatus);
        }

        VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));

        if ((vehicle.isArchived() || "INACTIVE".equals(vehicle.getStatus()) || !"APPROVED".equals(vehicle.getApprovalStatus()))
                && Set.of("READY_FOR_PICKUP", "ACTIVE").contains(targetStatus)) {
            throw new ApiException(HttpStatus.CONFLICT, "Vehicle is inactive, archived or awaiting approval");
        }
        if ("CONFIRMED".equals(targetStatus)) {
            AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, b.getPickupDate(), b.getReturnDate(), b.getId());
            if (!avail.available()) {
                throw new ApiException(HttpStatus.CONFLICT, avail.reason());
            }
            if ("AVAILABLE".equals(vehicle.getStatus())) {
                vehicle.setStatus("RESERVED");
                vehicleRepo.save(vehicle);
            }
        } else if ("ACTIVE".equals(targetStatus)) {
            vehicle.setStatus("RENTED");
            vehicleRepo.save(vehicle);
        } else if ("REJECTED".equals(targetStatus) || "NO_SHOW".equals(targetStatus)) {
            if ("RESERVED".equals(vehicle.getStatus())) {
                vehicle.setStatus("AVAILABLE");
                vehicleRepo.save(vehicle);
            }
        } else if ("COMPLETED".equals(targetStatus)) {
            vehicle.setTotalTrips(vehicle.getTotalTrips() + 1);
            if ("RENTED".equals(vehicle.getStatus()) || "RESERVED".equals(vehicle.getStatus())) {
                vehicle.setStatus("AVAILABLE");
            }
            vehicleRepo.save(vehicle);
            awardCompletionLoyaltyPoints(b);
            customerRepo.findById(b.getCustomerId()).ifPresent(c -> {
                c.setTotalSpend(c.getTotalSpend().add(b.getTotalAmount()));
                customerRepo.save(c);
            });
        }

        b.setStatus(targetStatus);
        appendTimeline(b, targetStatus, principal.name(), note != null && !note.isBlank() ? note : "Status updated to " + targetStatus);
        BookingEntity saved = bookingRepo.save(b);

        auditLogService.record(principal, "BOOKING_" + targetStatus, "BOOKING", b.getReferenceCode(),
                note != null ? note : "Transitioned to " + targetStatus);
        pushNotification(b.getCustomerId(), "CUSTOMER",
                "Booking " + targetStatus + ": " + b.getReferenceCode(),
                "Your booking for " + b.getVehicleName() + " is now " + targetStatus + ".",
                "BOOKING", "/customer/bookings");

        return mapper.toBookingDto(saved);
    }

    @Transactional
    public BookingDto cancelBooking(String bookingId, String reason, String remarks, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));

        if (principal.role() == Role.CUSTOMER) {
            String myCust = identityService.resolveCustomerId(principal);
            if (!b.getCustomerId().equals(myCust)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You can only cancel your own booking");
            }
        } else if (principal.role() == Role.VEHICLE_OWNER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Owners must reject pending requests instead of cancelling");
        }

        if (!Set.of("PENDING", "CONFIRMED", "READY_FOR_PICKUP").contains(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot cancel a booking in status " + b.getStatus());
        }
        if (reason == null || reason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cancellation reason is required");
        }

        VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));

        Instant now = Instant.now();
        long hoursUntilPickup = Duration.between(now, b.getPickupDate()).toHours();
        boolean paid = "PAID".equalsIgnoreCase(b.getPaymentStatus());
        BigDecimal fee = BigDecimal.ZERO;
        BigDecimal refundAmt = BigDecimal.ZERO;

        if (paid) {
            if (hoursUntilPickup < 24) {
                fee = b.getBaseAmount().multiply(new BigDecimal("0.25")).setScale(0, RoundingMode.HALF_UP);
            }
            refundAmt = b.getTotalAmount().subtract(fee).max(BigDecimal.ZERO);
        }

        b.setStatus("CANCELLED");
        b.setCancellationReason(reason.trim());
        b.setCancellationRemarks(remarks);
        b.setCancelledAt(now);
        b.setCancellationFeeAmount(fee);
        b.setRefundAmount(refundAmt);
        if (paid) {
            b.setPaymentStatus(refundAmt.compareTo(BigDecimal.ZERO) > 0 ? "REFUNDED" : b.getPaymentStatus());
        }
        appendTimeline(b, "CANCELLED", principal.name(),
                "Cancelled: " + reason.trim() + (paid ? " | Refund ₹" + refundAmt : ""));

        if ("RESERVED".equals(vehicle.getStatus())) {
            vehicle.setStatus("AVAILABLE");
            vehicleRepo.save(vehicle);
        }

        BookingEntity saved = bookingRepo.save(b);

        if (paid && refundAmt.compareTo(BigDecimal.ZERO) > 0) {
            RefundEntity refund = new RefundEntity();
            refund.setId("ref-" + UUID.randomUUID().toString().substring(0, 8));
            refund.setBookingId(b.getId());
            refund.setBookingRef(b.getReferenceCode());
            refund.setCustomerId(b.getCustomerId());
            refund.setAmount(refundAmt);
            refund.setReason("Booking cancellation: " + reason.trim());
            refund.setStatus("REQUESTED");
            refundRepo.save(refund);
        }

        pushNotification(b.getCustomerId(), "CUSTOMER", "Booking Cancelled: " + b.getReferenceCode(),
                "Cancellation confirmed." + (refundAmt.compareTo(BigDecimal.ZERO) > 0 ? " Refund ₹" + refundAmt + " initiated." : ""),
                "CANCELLATION", "/customer/bookings");
        pushNotification(b.getOwnerId(), "VEHICLE_OWNER", "Booking Cancelled: " + b.getReferenceCode(),
                b.getCustomerName() + " cancelled " + b.getVehicleName() + ".",
                "CANCELLATION", "/owner/bookings");

        return mapper.toBookingDto(saved);
    }

    @Transactional
    public BookingDto requestReschedule(String bookingId, String newPickupIso, String newReturnIso, String reason, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceCustomerOwnership(b, principal);
        if (!Set.of("PENDING", "CONFIRMED").contains(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only PENDING or CONFIRMED bookings can be rescheduled");
        }
        Instant nextStart = parseInstant(newPickupIso);
        Instant nextEnd = parseInstant(newReturnIso);
        if (nextStart == null || nextEnd == null || !nextEnd.isAfter(nextStart)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Return date must be after pickup date");
        }
        VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, nextStart, nextEnd, b.getId());
        if (!avail.available()) {
            throw new ApiException(HttpStatus.CONFLICT, avail.reason());
        }

        PriceCalculationResponse quote = pricingService.calculate(new PriceCalculationRequest(
                vehicle.getId(), nextStart.toString(), nextEnd.toString(), b.getDurationType(),
                jsonHelper.readStringList(b.getAddonsJson()), jsonHelper.readIntMap(b.getAddonQuantitiesJson()),
                b.isAdditionalDriver(), b.getInsurancePlan(), BigDecimal.ZERO, BigDecimal.ZERO, b.getCouponCode()
        ));

        Map<String, Object> record = new LinkedHashMap<>();
        record.put("id", "rsc-" + UUID.randomUUID().toString().substring(0, 8));
        record.put("requestedPickupDate", nextStart.toString());
        record.put("requestedReturnDate", nextEnd.toString());
        record.put("originalPickupDate", b.getPickupDate().toString());
        record.put("originalReturnDate", b.getReturnDate().toString());
        record.put("originalTotalAmount", b.getTotalAmount());
        record.put("revisedTotalAmount", quote.totalPayable());
        record.put("priceDifference", quote.totalPayable().subtract(b.getTotalAmount()));
        record.put("reason", reason == null ? "" : reason.trim());
        record.put("status", "PENDING");
        record.put("requestedAt", Instant.now().toString());

        List<Map<String, Object>> history = new ArrayList<>(
                jsonHelper.readValue(b.getRescheduleHistoryJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
        );
        history.add(0, record);
        b.setRescheduleRequestJson(jsonHelper.toJson(record));
        b.setRescheduleHistoryJson(jsonHelper.toJson(history));
        appendTimeline(b, b.getStatus(), principal.name(), "Reschedule requested by customer");
        return mapper.toBookingDto(bookingRepo.save(b));
    }

    @Transactional
    public BookingDto resolveReschedule(String bookingId, boolean approved, String note, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceApprovalOrStaffAccess(b, principal, b.getStatus());

        Map<String, Object> req = jsonHelper.readValue(b.getRescheduleRequestJson(), new TypeReference<>() {}, null);
        if (req == null) throw new ApiException(HttpStatus.NOT_FOUND, "No pending reschedule request");

        if (approved) {
            Instant nextStart = parseInstant(String.valueOf(req.get("requestedPickupDate")));
            Instant nextEnd = parseInstant(String.valueOf(req.get("requestedReturnDate")));
            VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
            AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, nextStart, nextEnd, b.getId());
            if (!avail.available()) throw new ApiException(HttpStatus.CONFLICT, avail.reason());

            b.setPickupDate(nextStart);
            b.setReturnDate(nextEnd);
            b.setTotalAmount(new BigDecimal(String.valueOf(req.get("revisedTotalAmount"))));
        }

        req.put("status", approved ? "APPROVED" : "REJECTED");
        req.put("resolvedAt", Instant.now().toString());
        req.put("resolvedBy", principal.name());
        req.put("resolutionNote", note);
        b.setRescheduleRequestJson(jsonHelper.toJson(req));
        appendTimeline(b, b.getStatus(), principal.name(),
                "Reschedule request " + (approved ? "approved" : "rejected"));
        BookingEntity saved = bookingRepo.save(b);

        pushNotification(b.getCustomerId(), "CUSTOMER",
                "Reschedule " + (approved ? "Approved" : "Rejected") + ": " + b.getReferenceCode(),
                "Your reschedule request was " + (approved ? "approved" : "rejected") + ".",
                "RESCHEDULING", "/customer/bookings");
        return mapper.toBookingDto(saved);
    }

    @Transactional
    public BookingDto requestExtension(String bookingId, String newReturnIso, String reason, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceCustomerOwnership(b, principal);
        if (!"ACTIVE".equals(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Extensions are only allowed for ACTIVE rentals");
        }
        Instant nextRet = parseInstant(newReturnIso);
        if (nextRet == null || !nextRet.isAfter(b.getReturnDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Requested return date must be after current return date");
        }
        VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, b.getReturnDate(), nextRet, b.getId());
        if (!avail.available()) throw new ApiException(HttpStatus.CONFLICT, avail.reason());

        PriceCalculationResponse revised = pricingService.calculate(new PriceCalculationRequest(
                vehicle.getId(), b.getPickupDate().toString(), nextRet.toString(), b.getDurationType(),
                jsonHelper.readStringList(b.getAddonsJson()), jsonHelper.readIntMap(b.getAddonQuantitiesJson()),
                b.isAdditionalDriver(), b.getInsurancePlan(), BigDecimal.ZERO, BigDecimal.ZERO, b.getCouponCode()
        ));
        BigDecimal additionalAmount = revised.totalPayable().subtract(b.getTotalAmount()).max(BigDecimal.ZERO);
        long addHours = Math.max(1, Duration.between(b.getReturnDate(), nextRet).toHours());

        Map<String, Object> ext = new LinkedHashMap<>();
        ext.put("id", "ext-" + UUID.randomUUID().toString().substring(0, 8));
        ext.put("originalReturnDate", b.getReturnDate().toString());
        ext.put("requestedReturnDate", nextRet.toString());
        ext.put("additionalHours", addHours);
        ext.put("additionalDurationLabel", addHours + " hrs");
        ext.put("originalTotalAmount", b.getTotalAmount());
        ext.put("additionalAmount", additionalAmount);
        ext.put("revisedTotalAmount", revised.totalPayable());
        ext.put("reason", reason == null ? "" : reason.trim());
        ext.put("status", "PENDING");
        ext.put("requestedAt", Instant.now().toString());

        List<Map<String, Object>> history = new ArrayList<>(
                jsonHelper.readValue(b.getExtensionHistoryJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
        );
        history.add(0, ext);
        b.setExtensionRequestedTo(nextRet);
        b.setExtensionStatus("PENDING");
        b.setExtensionRequestJson(jsonHelper.toJson(ext));
        b.setExtensionHistoryJson(jsonHelper.toJson(history));
        appendTimeline(b, b.getStatus(), principal.name(), "Extension requested to " + nextRet);
        return mapper.toBookingDto(bookingRepo.save(b));
    }

    @Transactional
    public BookingDto resolveExtension(String bookingId, boolean approved, String note, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceApprovalOrStaffAccess(b, principal, b.getStatus());
        if (b.getExtensionRequestedTo() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Extension request not found");
        }
        Map<String, Object> ext = jsonHelper.readValue(b.getExtensionRequestJson(), new TypeReference<>() {}, new LinkedHashMap<>());
        if (approved) {
            VehicleEntity vehicle = vehicleRepo.findByIdForUpdate(b.getVehicleId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
            AvailabilityCheckResponse avail = catalogService.checkAvailabilityInternal(vehicle, b.getReturnDate(), b.getExtensionRequestedTo(), b.getId());
            if (!avail.available()) throw new ApiException(HttpStatus.CONFLICT, avail.reason());

            b.setReturnDate(b.getExtensionRequestedTo());
            if (ext.get("revisedTotalAmount") != null) {
                b.setTotalAmount(new BigDecimal(String.valueOf(ext.get("revisedTotalAmount"))));
            }
        }
        b.setExtensionStatus(approved ? "APPROVED" : "REJECTED");
        ext.put("status", approved ? "APPROVED" : "REJECTED");
        ext.put("resolvedAt", Instant.now().toString());
        ext.put("resolvedBy", principal.name());
        ext.put("resolutionNote", note);
        b.setExtensionRequestJson(jsonHelper.toJson(ext));
        appendTimeline(b, b.getStatus(), principal.name(), "Extension " + (approved ? "approved" : "rejected"));
        BookingEntity saved = bookingRepo.save(b);

        pushNotification(b.getCustomerId(), "CUSTOMER",
                "Extension " + (approved ? "Approved" : "Rejected") + ": " + b.getReferenceCode(),
                "Your rental extension was " + (approved ? "approved" : "rejected") + ".",
                "EXTENSION", "/customer/bookings");
        return mapper.toBookingDto(saved);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getTimeline(String bookingId, UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        enforceReadAccess(b, principal);
        BookingDto dto = mapper.toBookingDto(b);
        return Map.of("booking", dto, "events", dto.timeline());
    }

    private void awardCompletionLoyaltyPoints(BookingEntity b) {
        if (loyaltyTxRepo.existsByCustomerIdAndBookingIdAndType(b.getCustomerId(), b.getId(), "EARNED")) {
            return;
        }
        int earned = Math.max(10, b.getTotalAmount().divide(BigDecimal.valueOf(100), 0, RoundingMode.FLOOR).intValue());
        LoyaltyTransactionEntity tx = new LoyaltyTransactionEntity();
        tx.setId("ltx-" + UUID.randomUUID().toString().substring(0, 8));
        tx.setCustomerId(b.getCustomerId());
        tx.setType("EARNED");
        tx.setPoints(earned);
        tx.setTitle("Trip Completed: " + b.getReferenceCode());
        tx.setDescription("Points earned for completed rental on " + b.getVehicleName());
        tx.setBookingId(b.getId());
        tx.setBookingRef(b.getReferenceCode());
        loyaltyTxRepo.save(tx);
    }

    public void appendTimeline(BookingEntity b, String status, String actor, String note) {
        List<Map<String, Object>> timeline = new ArrayList<>(
                jsonHelper.readValue(b.getTimelineJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
        );
        timeline.add(Map.of(
                "status", status,
                "timestamp", Instant.now().toString(),
                "actor", actor,
                "note", note
        ));
        b.setTimelineJson(jsonHelper.toJson(timeline));
    }

    private void pushNotification(String userId, String role, String title, String message, String category, String actionPath) {
        NotificationEntity n = new NotificationEntity();
        n.setId("notif-" + UUID.randomUUID().toString().substring(0, 8));
        n.setUserId(userId);
        n.setTargetRole(role);
        n.setTitle(title);
        n.setMessage(message);
        n.setCategory(category);
        n.setRead(false);
        n.setActionPath(actionPath);
        notificationRepo.save(n);
    }

    private void enforceReadAccess(BookingEntity b, UserPrincipal principal) {
        if (principal.role() == Role.CUSTOMER) {
            if (!b.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to view this booking");
            }
        } else if (principal.role() == Role.VEHICLE_OWNER) {
            if (!b.getOwnerId().equals(identityService.resolveOwnerId(principal))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to view this booking");
            }
        }
    }

    private void enforceCustomerOwnership(BookingEntity b, UserPrincipal principal) {
        if (principal.role() == Role.CUSTOMER && !b.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only modify your own booking");
        }
    }

    private void enforceApprovalOrStaffAccess(BookingEntity b, UserPrincipal principal, String targetStatus) {
        if (principal.role() == Role.CUSTOMER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Customers cannot approve or transition booking lifecycle states");
        }
        if (principal.role() == Role.VEHICLE_OWNER) {
            if (!b.getOwnerId().equals(identityService.resolveOwnerId(principal))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to manage another owner's booking");
            }
            if (!Set.of("CONFIRMED", "REJECTED", b.getStatus()).contains(targetStatus.toUpperCase())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Owners can only approve or reject pending requests");
            }
        }
    }

    private String generateUniqueReference() {
        String year = String.valueOf(Year.now().getValue());
        for (int i = 0; i < 20; i++) {
            String ref = "DS-" + year + "-" + (1000 + RANDOM.nextInt(9000));
            if (!bookingRepo.existsByReferenceCode(ref)) return ref;
        }
        return "DS-" + year + "-" + System.currentTimeMillis() % 100000;
    }

    private Instant parseInstant(String iso) {
        if (iso == null || iso.isBlank()) return null;
        try {
            return Instant.parse(iso);
        } catch (Exception e) {
            return null;
        }
    }
}
