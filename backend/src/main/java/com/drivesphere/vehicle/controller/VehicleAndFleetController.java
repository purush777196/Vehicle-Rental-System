package com.drivesphere.vehicle.controller;

import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.common.dto.DomainDtos.BranchDto;
import com.drivesphere.common.dto.DomainDtos.VehicleDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.fleet.model.FleetTransferEntity;
import com.drivesphere.fleet.repository.BranchRepository;
import com.drivesphere.fleet.repository.FleetTransferRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import com.drivesphere.vehicle.service.VehicleCatalogService;
import com.drivesphere.vehicle.service.VehicleCatalogService.AvailabilityCheckResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api")
public class VehicleAndFleetController {

    private final VehicleCatalogService catalogService;
    private final VehicleRepository vehicleRepository;
    private final BranchRepository branchRepository;
    private final FleetTransferRepository transferRepository;
    private final BookingRepository bookingRepository;
    private final DomainMapper mapper;

    public VehicleAndFleetController(
            VehicleCatalogService catalogService,
            VehicleRepository vehicleRepository,
            BranchRepository branchRepository,
            FleetTransferRepository transferRepository,
            BookingRepository bookingRepository,
            DomainMapper mapper
    ) {
        this.catalogService = catalogService;
        this.vehicleRepository = vehicleRepository;
        this.branchRepository = branchRepository;
        this.transferRepository = transferRepository;
        this.bookingRepository = bookingRepository;
        this.mapper = mapper;
    }

    @GetMapping("/vehicles")
    public List<VehicleDto> listVehicles(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String fuelType,
            @RequestParam(required = false) String transmission,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String brand,
            @RequestParam(required = false) String model,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer minSeats,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) String pickupDate,
            @RequestParam(required = false) String returnDate,
            @RequestParam(defaultValue = "false") boolean onlyAvailable,
            @RequestParam(defaultValue = "false") boolean includeAll,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return catalogService.listVehicles(
                search, category, fuelType, transmission, city, brand, model,
                minPrice, maxPrice, minSeats, minRating, pickupDate, returnDate,
                onlyAvailable, includeAll, principal
        );
    }

    @GetMapping("/vehicles/{id}")
    public VehicleDto getVehicle(
            @PathVariable String id,
            @RequestParam(defaultValue = "false") boolean includeAll,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return catalogService.getVehicle(id, includeAll, principal);
    }

    @GetMapping("/vehicles/{id}/similar")
    public List<VehicleDto> getSimilarVehicles(
            @PathVariable String id,
            @RequestParam(defaultValue = "3") int limit
    ) {
        return catalogService.getSimilarVehicles(id, limit);
    }

    @PostMapping("/vehicles")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'FLEET_MANAGER', 'SUPER_ADMIN')")
    public VehicleDto createVehicle(@RequestBody Map<String, Object> payload, @AuthenticationPrincipal UserPrincipal principal) {
        return catalogService.createVehicle(payload, principal);
    }

    @PutMapping("/vehicles/{id}")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'FLEET_MANAGER', 'MAINTENANCE_MANAGER', 'SUPER_ADMIN')")
    public VehicleDto updateVehicle(@PathVariable String id, @RequestBody Map<String, Object> patch, @AuthenticationPrincipal UserPrincipal principal) {
        return catalogService.updateVehicle(id, patch, principal);
    }

    @GetMapping({"/vehicles/{id}/availability", "/availability/check"})
    public AvailabilityCheckResponse checkAvailability(
            @PathVariable(required = false) String id,
            @RequestParam(required = false) String vehicleId,
            @RequestParam String pickupDate,
            @RequestParam String returnDate,
            @RequestParam(required = false) String excludeBookingId
    ) {
        String targetId = id != null ? id : vehicleId;
        if (targetId == null || targetId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "vehicleId is required");
        }
        return catalogService.checkAvailability(targetId, pickupDate, returnDate, excludeBookingId);
    }

    @GetMapping("/availability/calendar")
    public Map<String, Object> availabilityCalendar(
            @RequestParam String vehicleId,
            @RequestParam(required = false) String excludeBookingId
    ) {
        VehicleDto vehicle = catalogService.getVehicle(vehicleId, false, null);
        List<Map<String, String>> periods = new ArrayList<>();
        bookingRepository.findAll().stream()
                .filter(b -> b.getVehicleId().equals(vehicleId))
                .filter(b -> excludeBookingId == null || !b.getId().equals(excludeBookingId))
                .filter(b -> VehicleCatalogService.BLOCKING_BOOKING_STATUSES.contains(b.getStatus()))
                .forEach(b -> periods.add(Map.of(
                        "startDate", b.getPickupDate().toString().substring(0, 10),
                        "endDate", b.getReturnDate().toString().substring(0, 10),
                        "type", "BOOKED",
                        "reference", b.getReferenceCode()
                )));
        for (String blocked : vehicle.blockedDates()) {
            String key = blocked.length() >= 10 ? blocked.substring(0, 10) : blocked;
            periods.add(Map.of(
                    "startDate", key,
                    "endDate", key,
                    "type", "BLOCKED",
                    "reference", "Owner Blocked Date"
            ));
        }
        return Map.of(
                "vehicleId", vehicleId,
                "periods", periods
        );
    }

    @GetMapping("/fleet/branches")
    public List<BranchDto> listBranches() {
        return branchRepository.findAll().stream().map(mapper::toBranchDto).toList();
    }

    @PatchMapping("/fleet/vehicles/{id}/status")
    @PreAuthorize("hasAnyRole('FLEET_MANAGER', 'OPERATIONS_STAFF', 'MAINTENANCE_MANAGER', 'SUPER_ADMIN')")
    public VehicleDto updateFleetStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        VehicleEntity v = vehicleRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        String status = body.getOrDefault("status", "").trim().toUpperCase();
        if (status.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Status is required");
        v.setStatus(status);
        return mapper.toVehicleDto(vehicleRepository.save(v));
    }

    @GetMapping("/fleet/transfers")
    @PreAuthorize("hasAnyRole('FLEET_MANAGER', 'OPERATIONS_STAFF', 'SUPER_ADMIN')")
    public List<FleetTransferEntity> listTransfers() {
        return transferRepository.findAllByOrderByRequestedAtDesc();
    }

    @PostMapping("/fleet/transfers")
    @PreAuthorize("hasAnyRole('FLEET_MANAGER', 'SUPER_ADMIN')")
    public FleetTransferEntity createTransfer(@RequestBody FleetTransferEntity transfer, @AuthenticationPrincipal UserPrincipal principal) {
        VehicleEntity v = vehicleRepository.findById(transfer.getVehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        if ("MAINTENANCE".equalsIgnoreCase(v.getStatus()) || "INACTIVE".equalsIgnoreCase(v.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot transfer inactive or maintenance-blocked vehicle");
        }
        transfer.setId("trf-" + UUID.randomUUID().toString().substring(0, 8));
        transfer.setVehicleName(v.getName());
        transfer.setRequestedBy(principal.name());
        transfer.setStatus("PENDING");
        return transferRepository.save(transfer);
    }

    @PatchMapping("/fleet/transfers/{id}/status")
    @PreAuthorize("hasAnyRole('FLEET_MANAGER', 'SUPER_ADMIN')")
    public FleetTransferEntity updateTransferStatus(@PathVariable String id, @RequestBody Map<String, String> body) {
        FleetTransferEntity t = transferRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transfer not found"));
        String nextStatus = body.getOrDefault("status", "COMPLETED").toUpperCase();
        t.setStatus(nextStatus);
        if ("COMPLETED".equals(nextStatus)) {
            vehicleRepository.findById(t.getVehicleId()).ifPresent(v -> {
                v.setBranchId(t.getToBranchId());
                branchRepository.findById(t.getToBranchId()).ifPresent(b -> {
                    v.setCity(b.getCity());
                    v.setLocationName(b.getName());
                });
                vehicleRepository.save(v);
            });
        }
        return transferRepository.save(t);
    }
}
