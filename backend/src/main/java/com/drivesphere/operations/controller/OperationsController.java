package com.drivesphere.operations.controller;

import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.booking.service.BookingWorkflowService;
import com.drivesphere.common.dto.DomainDtos.BookingDto;
import com.drivesphere.common.dto.DomainDtos.InspectionDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.operations.model.InspectionEntity;
import com.drivesphere.operations.repository.InspectionRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api")
public class OperationsController {

    private final BookingRepository bookingRepo;
    private final VehicleRepository vehicleRepo;
    private final CustomerProfileRepository customerRepo;
    private final InspectionRepository inspectionRepo;
    private final BookingWorkflowService bookingWorkflowService;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public OperationsController(
            BookingRepository bookingRepo,
            VehicleRepository vehicleRepo,
            CustomerProfileRepository customerRepo,
            InspectionRepository inspectionRepo,
            BookingWorkflowService bookingWorkflowService,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.bookingRepo = bookingRepo;
        this.vehicleRepo = vehicleRepo;
        this.customerRepo = customerRepo;
        this.inspectionRepo = inspectionRepo;
        this.bookingWorkflowService = bookingWorkflowService;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @GetMapping("/operations/pickups")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public List<BookingDto> listPickupQueue() {
        return bookingRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(b -> Set.of("CONFIRMED", "READY_FOR_PICKUP").contains(b.getStatus()))
                .map(mapper::toBookingDto)
                .toList();
    }

    @GetMapping("/operations/returns")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'BOOKING_MANAGER', 'FINANCE_MANAGER', 'SUPER_ADMIN')")
    public List<BookingDto> listReturnQueue() {
        return bookingRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(b -> Set.of("ACTIVE", "RETURN_PENDING").contains(b.getStatus()))
                .map(mapper::toBookingDto)
                .toList();
    }

    @GetMapping("/inspections")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'FLEET_MANAGER', 'MAINTENANCE_MANAGER', 'SUPER_ADMIN')")
    public List<InspectionDto> listInspections() {
        return inspectionRepo.findAllByOrderByCompletedAtDesc().stream().map(mapper::toInspectionDto).toList();
    }

    @PostMapping("/inspections")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'FLEET_MANAGER', 'MAINTENANCE_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public InspectionDto createInspection(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        String bookingId = String.valueOf(body.getOrDefault("bookingId", ""));
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        InspectionEntity insp = buildInspection(b, String.valueOf(body.getOrDefault("type", "PRE_RENTAL")), body, principal);
        return mapper.toInspectionDto(inspectionRepo.save(insp));
    }

    @PostMapping("/bookings/{id}/pickup")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public BookingDto executePickup(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingEntity b = bookingRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!Set.of("CONFIRMED", "READY_FOR_PICKUP").contains(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Pickup handover requires CONFIRMED or READY_FOR_PICKUP status");
        }
        String suppliedOtp = body.get("otpCode") == null ? null : String.valueOf(body.get("otpCode")).trim();
        if (suppliedOtp != null && !suppliedOtp.isBlank() && !suppliedOtp.equals(b.getOtpCode())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid handover OTP code");
        }

        CustomerProfileEntity cust = customerRepo.findById(b.getCustomerId()).orElse(null);
        if (cust != null && "SUSPENDED".equalsIgnoreCase(cust.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Cannot hand over vehicle to a suspended customer");
        }

        InspectionEntity insp = buildInspection(b, "PRE_RENTAL", body, principal);
        inspectionRepo.save(insp);

        VehicleEntity v = vehicleRepo.findById(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        v.setOdometerKm(insp.getOdometerKm());
        v.setFuelLevelPercent(insp.getFuelLevelPercent());
        v.setStatus("RENTED");
        vehicleRepo.save(v);

        if ("CONFIRMED".equals(b.getStatus())) {
            b.setStatus("READY_FOR_PICKUP");
            bookingWorkflowService.appendTimeline(b, "READY_FOR_PICKUP", principal.name(), "Pre-rental KYC & vehicle preparation completed");
        }
        bookingRepo.save(b);
        return bookingWorkflowService.transitionStatus(b.getId(), "ACTIVE", "Vehicle handed over to customer (Odometer " + insp.getOdometerKm() + " km)", principal);
    }

    @PostMapping("/bookings/{id}/return")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public BookingDto executeReturn(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingEntity b = bookingRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!"ACTIVE".equals(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Return workflow requires an ACTIVE booking");
        }

        InspectionEntity insp = buildInspection(b, "POST_RENTAL", body, principal);
        inspectionRepo.save(insp);

        BigDecimal extraCharges = insp.getDamageChargeAmount()
                .add(insp.getExtraKmCharges())
                .add(insp.getFuelShortageCharges())
                .add(insp.getLateFeeCharges());

        b.setLateFeeAmount(b.getLateFeeAmount().add(insp.getLateFeeCharges()));
        b.setDamageChargeAmount(b.getDamageChargeAmount().add(insp.getDamageChargeAmount()));
        b.setTotalAmount(b.getTotalAmount().add(extraCharges));

        VehicleEntity v = vehicleRepo.findById(b.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        v.setOdometerKm(insp.getOdometerKm());
        v.setFuelLevelPercent(insp.getFuelLevelPercent());

        boolean hasDamage = insp.getDamageChargeAmount().compareTo(BigDecimal.ZERO) > 0
                || (insp.getDamageNotes() != null && insp.getDamageNotes().toLowerCase().contains("damage"));
        boolean clearanceComplete = Boolean.parseBoolean(String.valueOf(body.getOrDefault("clearanceComplete", false)));
        v.setStatus(hasDamage ? "MAINTENANCE" : (clearanceComplete ? "AVAILABLE" : "RESERVED"));
        vehicleRepo.save(v);

        bookingRepo.save(b);
        return bookingWorkflowService.transitionStatus(b.getId(), "RETURN_PENDING",
                "Vehicle returned & inspected (Extra charges ₹" + extraCharges + ")", principal);
    }

    @PostMapping("/bookings/{id}/inspection")
    @PreAuthorize("hasAnyRole('OPERATIONS_STAFF', 'MAINTENANCE_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public InspectionDto recordClearanceInspection(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingEntity b = bookingRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        InspectionEntity insp = buildInspection(b, String.valueOf(body.getOrDefault("type", "POST_RENTAL")), body, principal);
        InspectionEntity saved = inspectionRepo.save(insp);

        if (Boolean.parseBoolean(String.valueOf(body.getOrDefault("releaseVehicle", false)))) {
            vehicleRepo.findById(b.getVehicleId()).ifPresent(v -> {
                if (!"MAINTENANCE".equals(v.getStatus())) {
                    v.setStatus("AVAILABLE");
                    vehicleRepo.save(v);
                }
            });
        }
        return mapper.toInspectionDto(saved);
    }

    private InspectionEntity buildInspection(BookingEntity b, String type, Map<String, Object> body, UserPrincipal principal) {
        InspectionEntity insp = new InspectionEntity();
        insp.setId("insp-" + UUID.randomUUID().toString().substring(0, 8));
        insp.setBookingId(b.getId());
        insp.setBookingRef(b.getReferenceCode());
        insp.setVehicleId(b.getVehicleId());
        insp.setVehicleName(b.getVehicleName());
        insp.setType(type.toUpperCase());
        insp.setInspectorName(principal.name());
        insp.setOdometerKm(Integer.parseInt(String.valueOf(body.getOrDefault("odometerKm", 12000))));
        insp.setFuelLevelPercent(Integer.parseInt(String.valueOf(body.getOrDefault("fuelLevelPercent", 90))));
        insp.setCleanlinessRating(Integer.parseInt(String.valueOf(body.getOrDefault("cleanlinessRating", 5))));
        insp.setDamageNotes(String.valueOf(body.getOrDefault("damageNotes", "")));
        insp.setDamageChargeAmount(new BigDecimal(String.valueOf(body.getOrDefault("damageChargeAmount", "0"))));
        insp.setExtraKmCharges(new BigDecimal(String.valueOf(body.getOrDefault("extraKmCharges", "0"))));
        insp.setFuelShortageCharges(new BigDecimal(String.valueOf(body.getOrDefault("fuelShortageCharges", "0"))));
        insp.setLateFeeCharges(new BigDecimal(String.valueOf(body.getOrDefault("lateFeeCharges", "0"))));
        insp.setEvidenceLabelsJson(jsonHelper.toJson(body.getOrDefault("evidenceLabels", List.of())));
        insp.setChecklistJson(jsonHelper.toJson(body.getOrDefault("checklist", Map.of())));
        insp.setCustomerAcknowledged(Boolean.parseBoolean(String.valueOf(body.getOrDefault("customerAcknowledged", true))));
        return insp;
    }
}
