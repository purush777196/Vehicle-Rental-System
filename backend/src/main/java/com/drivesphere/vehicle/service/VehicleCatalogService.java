package com.drivesphere.vehicle.service;

import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.common.dto.DomainDtos.VehicleDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import com.drivesphere.maintenance.repository.MaintenanceRecordRepository;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Service
public class VehicleCatalogService {

    public static final List<String> BLOCKING_BOOKING_STATUSES = List.of(
            "PENDING", "CONFIRMED", "READY_FOR_PICKUP", "ACTIVE", "RETURN_PENDING"
    );

    private static final List<String> BLOCKING_MAINTENANCE_STATUSES = List.of(
            "SCHEDULED", "IN_PROGRESS", "OVERDUE", "EMERGENCY"
    );

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final VehicleRepository vehicleRepository;
    private final BookingRepository bookingRepository;
    private final MaintenanceRecordRepository maintenanceRepository;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;
    private final IdentityService identityService;

    public VehicleCatalogService(
            VehicleRepository vehicleRepository,
            BookingRepository bookingRepository,
            MaintenanceRecordRepository maintenanceRepository,
            DomainMapper mapper,
            JsonHelper jsonHelper,
            IdentityService identityService
    ) {
        this.vehicleRepository = vehicleRepository;
        this.bookingRepository = bookingRepository;
        this.maintenanceRepository = maintenanceRepository;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
        this.identityService = identityService;
    }

    public boolean isApprovedActive(VehicleEntity v) {
        return !v.isArchived()
                && "APPROVED".equalsIgnoreCase(v.getApprovalStatus())
                && !"INACTIVE".equalsIgnoreCase(v.getStatus())
                && !"PENDING_APPROVAL".equalsIgnoreCase(v.getStatus());
    }

    @Transactional(readOnly = true)
    public List<VehicleDto> listVehicles(
            String search,
            String category,
            String fuelType,
            String transmission,
            String city,
            String brand,
            String model,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Integer minSeats,
            BigDecimal minRating,
            String pickupDate,
            String returnDate,
            boolean onlyAvailable,
            boolean includeAll,
            UserPrincipal principal
    ) {
        boolean canSeeAll = includeAll && principal != null && identityService.isStaffOrAdmin(principal);
        List<VehicleEntity> all = vehicleRepository.findAll();

        Set<String> fuelFilter = splitUpperSet(fuelType);
        Set<String> transFilter = splitUpperSet(transmission);
        Set<String> cityFilter = splitLowerSet(city);
        Set<String> brandFilter = splitLowerSet(brand);

        Instant start = parseInstantSafe(pickupDate);
        Instant end = parseInstantSafe(returnDate);

        return all.stream()
                .filter(v -> canSeeAll || isApprovedActive(v))
                .filter(v -> !onlyAvailable || "AVAILABLE".equalsIgnoreCase(v.getStatus()))
                .filter(v -> matchesSearch(v, search))
                .filter(v -> category == null || category.isBlank() || "ALL".equalsIgnoreCase(category) || category.equalsIgnoreCase(v.getCategory()))
                .filter(v -> fuelFilter.isEmpty() || fuelFilter.contains(v.getFuelType().toUpperCase()))
                .filter(v -> transFilter.isEmpty() || transFilter.contains(v.getTransmission().toUpperCase()))
                .filter(v -> cityFilter.isEmpty() || cityFilter.contains(v.getCity().toLowerCase()))
                .filter(v -> brandFilter.isEmpty() || brandFilter.contains(v.getBrand().toLowerCase()))
                .filter(v -> model == null || model.isBlank() || v.getModel().toLowerCase().contains(model.trim().toLowerCase()))
                .filter(v -> minPrice == null || v.getDailyRate().compareTo(minPrice) >= 0)
                .filter(v -> maxPrice == null || v.getDailyRate().compareTo(maxPrice) <= 0)
                .filter(v -> minSeats == null || v.getSeatingCapacity() >= minSeats)
                .filter(v -> minRating == null || v.getRating().compareTo(minRating) >= 0)
                .filter(v -> start == null || end == null || !end.isAfter(start) || checkAvailabilityInternal(v, start, end, null).available())
                .sorted(Comparator.comparing(VehicleEntity::getTotalTrips).reversed())
                .map(mapper::toVehicleDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleDto getVehicle(String id, boolean includeAll, UserPrincipal principal) {
        VehicleEntity v = vehicleRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        boolean privileged = includeAll && principal != null && (identityService.isStaffOrAdmin(principal)
                || v.getOwnerId().equals(identityService.resolveOwnerId(principal)));
        if (!privileged && !isApprovedActive(v)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found");
        }
        return mapper.toVehicleDto(v);
    }

    @Transactional(readOnly = true)
    public List<VehicleDto> getSimilarVehicles(String id, int limit) {
        VehicleEntity target = vehicleRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        return vehicleRepository.findAll().stream()
                .filter(v -> !v.getId().equals(target.getId()))
                .filter(v -> isApprovedActive(v) && "AVAILABLE".equalsIgnoreCase(v.getStatus()))
                .sorted(Comparator.comparingInt((VehicleEntity v) -> {
                    int score = 0;
                    if (v.getCategory().equalsIgnoreCase(target.getCategory())) score += 50;
                    if (v.getCity().equalsIgnoreCase(target.getCity())) score += 10;
                    if (v.getFuelType().equalsIgnoreCase(target.getFuelType())) score += 8;
                    BigDecimal diff = v.getDailyRate().subtract(target.getDailyRate()).abs();
                    if (diff.compareTo(new BigDecimal("1000")) <= 0) score += 20;
                    return -score;
                }).thenComparing(VehicleEntity::getRating, Comparator.reverseOrder()))
                .limit(Math.max(1, Math.min(limit, 8)))
                .map(mapper::toVehicleDto)
                .toList();
    }

    public record AvailabilityCheckResponse(boolean available, String conflictRef, String reason) {}

    @Transactional(readOnly = true)
    public AvailabilityCheckResponse checkAvailability(String vehicleId, String pickupIso, String returnIso, String excludeBookingId) {
        VehicleEntity v = vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        Instant start = parseInstantSafe(pickupIso);
        Instant end = parseInstantSafe(returnIso);
        if (start == null || end == null || !end.isAfter(start)) {
            return new AvailabilityCheckResponse(false, null, "Return date must be after pickup date");
        }
        return checkAvailabilityInternal(v, start, end, excludeBookingId);
    }

    public AvailabilityCheckResponse checkAvailabilityInternal(VehicleEntity v, Instant start, Instant end, String excludeBookingId) {
        if (v.isArchived()) return new AvailabilityCheckResponse(false, null, "Vehicle is archived");
        if (!"APPROVED".equalsIgnoreCase(v.getApprovalStatus())
                || "INACTIVE".equalsIgnoreCase(v.getStatus())
                || "PENDING_APPROVAL".equalsIgnoreCase(v.getStatus())
                || "MAINTENANCE".equalsIgnoreCase(v.getStatus())) {
            return new AvailabilityCheckResponse(false, null, "Vehicle is currently unavailable for booking (" + v.getStatus() + ")");
        }

        List<String> blockedDates = jsonHelper.readStringList(v.getBlockedDatesJson());
        LocalDate dStart = start.atZone(IST).toLocalDate();
        LocalDate dEnd = end.atZone(IST).toLocalDate();
        for (String blocked : blockedDates) {
            try {
                LocalDate bd = LocalDate.parse(blocked.substring(0, 10));
                if (!bd.isBefore(dStart) && !bd.isAfter(dEnd)) {
                    return new AvailabilityCheckResponse(false, null, "Owner blocked date: " + blocked);
                }
            } catch (Exception ignored) {}
        }

        List<BookingEntity> conflicts = bookingRepository.findConflictingBookings(
                v.getId(), start, end, BLOCKING_BOOKING_STATUSES, excludeBookingId
        );
        if (!conflicts.isEmpty()) {
            return new AvailabilityCheckResponse(false, conflicts.get(0).getReferenceCode(),
                    "Overlaps existing reservation " + conflicts.get(0).getReferenceCode());
        }

        List<MaintenanceRecordEntity> maintRecords = maintenanceRepository.findByVehicleIdOrderByCreatedAtDesc(v.getId());
        for (MaintenanceRecordEntity m : maintRecords) {
            if (BLOCKING_MAINTENANCE_STATUSES.contains(m.getStatus())) {
                try {
                    LocalDate md = LocalDate.parse(m.getScheduledDate().substring(0, 10));
                    if (!md.isBefore(dStart) && !md.isAfter(dEnd)) {
                        return new AvailabilityCheckResponse(false, m.getId(), "Scheduled maintenance on " + m.getScheduledDate());
                    }
                } catch (Exception ignored) {}
            }
        }

        return new AvailabilityCheckResponse(true, null, "Available");
    }

    @Transactional
    public VehicleDto createVehicle(Map<String, Object> payload, UserPrincipal principal) {
        String reg = registrationNumber(payload.get("registrationNumber"), null);
        String brand = requiredText(payload, "brand", 2, 80);
        String model = requiredText(payload, "model", 1, 80);
        String name = payload.containsKey("name") ? requiredText(payload, "name", 1, 140) : brand + " " + model;
        if (name.length() > 140) throw new ApiException(HttpStatus.BAD_REQUEST, "Vehicle name is too long");
        if (!(payload.get("pricing") instanceof Map<?, ?> pricing) || !pricing.containsKey("dailyRate")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Daily rental price is required");
        }

        OwnerProfileEntity owner = identityService.isStaffOrAdmin(principal) && payload.get("ownerId") != null
                ? null
                : identityService.requireOwnerProfile(principal);

        String ownerId = owner != null ? owner.getId() : String.valueOf(payload.get("ownerId"));
        String ownerName = owner != null ? owner.getName() : String.valueOf(payload.getOrDefault("ownerName", "DriveSphere Partner"));

        VehicleEntity v = new VehicleEntity();
        v.setId("veh-" + UUID.randomUUID().toString().substring(0, 8));
        v.setOwnerId(ownerId);
        v.setOwnerName(ownerName);
        v.setBranchId(String.valueOf(payload.getOrDefault("branchId", "br-blr")));
        v.setName(name);
        v.setBrand(brand);
        v.setModel(model);
        v.setFeaturesJson(jsonHelper.toJson(payload.getOrDefault("features", List.of("AC", "ABS", "Airbags"))));
        applySpecifications(v, payload, false);
        v.setRegistrationNumber(reg);
        v.setRegistrationExpiry(String.valueOf(payload.getOrDefault("registrationExpiry", "2035-12-31")));
        v.setChassisNumber(String.valueOf(payload.getOrDefault("chassisNumber", "CHS" + System.currentTimeMillis())));
        v.setColor(String.valueOf(payload.getOrDefault("color", "White")));
        v.setCity(String.valueOf(payload.getOrDefault("city", "Bengaluru")));
        v.setLocationName(String.valueOf(payload.getOrDefault("locationName", v.getCity() + " Hub")));
        v.setStatus(principal.role() == Role.SUPER_ADMIN ? "AVAILABLE" : "PENDING_APPROVAL");
        v.setApprovalStatus(principal.role() == Role.SUPER_ADMIN ? "APPROVED" : "PENDING");
        v.setApprovalSubmittedAt(LocalDate.now().toString());
        Object images = payload.getOrDefault("images", List.of("/images/car.svg"));
        if (!(images instanceof List<?> initial) || initial.size() > 8 ||
                initial.stream().anyMatch(item -> !(item instanceof String url) || !url.matches("/images/[a-zA-Z0-9_-]+[.]svg([?]v=.*)?"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Upload vehicle photos through the gallery");
        }
        v.setImagesJson(jsonHelper.toJson(initial));
        v.setBlockedDatesJson(jsonHelper.toJson(payload.getOrDefault("blockedDates", List.of())));
        applyValidatedPricing(v, pricing);
        v.setInsuranceProvider(String.valueOf(payload.getOrDefault("insuranceProvider", "HDFC ERGO General")));
        v.setInsurancePolicyNumber(String.valueOf(payload.getOrDefault("insurancePolicyNumber", "POL-PENDING")));
        v.setInsuranceExpiry(String.valueOf(payload.getOrDefault("insuranceExpiry", "2027-12-31")));
        v.setDescription(String.valueOf(payload.getOrDefault("description", "")));

        return mapper.toVehicleDto(vehicleRepository.save(v));
    }

    @Transactional
    public VehicleDto updateVehicle(String id, Map<String, Object> patch, UserPrincipal principal) {
        // Serialize archival with booking creation and confirmation on the same vehicle row.
        VehicleEntity v = vehicleRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        enforceVehicleMutationAccess(v, principal);

        if (patch.containsKey("registrationExpiry") || patch.containsKey("insuranceExpiry")) {
            List<Map<String, Object>> documents = jsonHelper.readValue(v.getDocumentsJson(),
                    new com.fasterxml.jackson.core.type.TypeReference<>() {}, List.of());
            for (var doc : documents) {
                String field = switch (String.valueOf(doc.get("documentType"))) {
                    case "RC" -> "registrationExpiry";
                    case "INSURANCE" -> "insuranceExpiry";
                    default -> null;
                };
                if (field != null && patch.containsKey(field) && !Objects.equals(doc.get("expiryDate"), patch.get(field))) {
                    throw new ApiException(HttpStatus.CONFLICT, "Replace the vehicle document to change its expiry date");
                }
            }
        }
        List<Object> previousIdentity = identityFields(v);
        if (patch.containsKey("name")) v.setName(requiredText(patch, "name", 1, 140));
        if (patch.containsKey("brand")) v.setBrand(requiredText(patch, "brand", 2, 80));
        if (patch.containsKey("model")) v.setModel(requiredText(patch, "model", 1, 80));
        applySpecifications(v, patch, true);
        if (patch.containsKey("city")) v.setCity(requiredText(patch, "city", 2, 80));
        if (patch.containsKey("locationName")) v.setLocationName(requiredText(patch, "locationName", 1, 160));
        if (patch.containsKey("description")) {
            if (!(patch.get("description") instanceof String text)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid description");
            }
            v.setDescription(text.trim());
        }
        if (patch.containsKey("registrationNumber")) {
            String number = registrationNumber(patch.get("registrationNumber"), id);
            if (!number.equals(compactNumber(v.getRegistrationNumber()))) v.setRegistrationNumber(number);
        }
        if (patch.containsKey("registrationState")) v.setRegistrationState(requiredText(patch, "registrationState", 2, 60));
        if (patch.containsKey("registrationAuthority")) v.setRegistrationAuthority(requiredText(patch, "registrationAuthority", 2, 80));
        if (patch.containsKey("registrationDate") || patch.containsKey("registrationExpiry")) {
            try {
                if (patch.containsKey("registrationDate")) v.setRegistrationDate(requiredText(patch, "registrationDate", 10, 10));
                if (patch.containsKey("registrationExpiry")) v.setRegistrationExpiry(requiredText(patch, "registrationExpiry", 10, 10));
                LocalDate expiry = LocalDate.parse(v.getRegistrationExpiry());
                if (v.getRegistrationDate() != null && !expiry.isAfter(LocalDate.parse(v.getRegistrationDate()))) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Registration expiry must follow registration date");
                }
            } catch (java.time.format.DateTimeParseException invalid) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid registration date");
            }
        }
        if (patch.containsKey("insuranceProvider")) v.setInsuranceProvider(String.valueOf(patch.get("insuranceProvider")));
        if (patch.containsKey("insurancePolicyNumber")) v.setInsurancePolicyNumber(String.valueOf(patch.get("insurancePolicyNumber")));
        if (patch.containsKey("insuranceStartDate")) v.setInsuranceStartDate(String.valueOf(patch.get("insuranceStartDate")));
        if (patch.containsKey("insuranceExpiry")) v.setInsuranceExpiry(String.valueOf(patch.get("insuranceExpiry")));
        if (patch.containsKey("insuranceDocumentName")) v.setInsuranceDocumentName(String.valueOf(patch.get("insuranceDocumentName")));
        if (patch.containsKey("images") && !jsonHelper.readStringList(v.getImagesJson()).equals(patch.get("images"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Use the vehicle gallery to update images");
        }
        if (patch.containsKey("blockedDates")) v.setBlockedDatesJson(jsonHelper.toJson(patch.get("blockedDates")));
        if (patch.containsKey("archived")) {
            if (!(patch.get("archived") instanceof Boolean archived)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "archived must be true or false");
            }
            if (archived != v.isArchived()) {
                if (principal.role() != Role.VEHICLE_OWNER && principal.role() != Role.SUPER_ADMIN) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Only the owner or administrator can archive or restore a vehicle");
                }
                if (archived && bookingRepository.hasActiveOrUpcomingRental(id, Instant.now())) {
                    throw new ApiException(HttpStatus.CONFLICT, "Cannot archive a vehicle with an active rental or upcoming confirmed booking");
                }
                v.setArchived(archived);
            }
        }
        if (patch.containsKey("status")) {
            String next = requiredText(patch, "status", 1, 24).toUpperCase(Locale.ROOT);
            if (!next.equals(v.getStatus())) changeStatus(v, next, principal);
        }
        if (patch.containsKey("pricing")) {
            if (!(patch.get("pricing") instanceof Map<?, ?> pricing) || pricing.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid rental pricing");
            }
            applyValidatedPricing(v, pricing);
        }
        if (!previousIdentity.equals(identityFields(v))) {
            v.setStatus("PENDING_APPROVAL");
            v.setApprovalStatus("PENDING");
            v.setApprovalSubmittedAt(LocalDate.now(IST).toString());
            v.setApprovalReviewedAt(null);
            v.setApprovalRejectionReason(null);
        }

        return mapper.toVehicleDto(vehicleRepository.save(v));
    }

    private void changeStatus(VehicleEntity v, String next, UserPrincipal principal) {
        boolean owner = principal.role() == Role.VEHICLE_OWNER;
        if (owner && !Set.of("AVAILABLE", "INACTIVE").contains(next)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Owners can only activate or deactivate vehicles");
        }
        if ("INACTIVE".equals(next) && bookingRepository.hasActiveOrUpcomingRental(v.getId(), Instant.now())) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot deactivate a vehicle with an active rental or upcoming confirmed booking");
        }
        if (owner && (v.isArchived() || !"APPROVED".equals(v.getApprovalStatus())
                || !Set.of("AVAILABLE", "INACTIVE").contains(v.getStatus()))) {
            throw new ApiException(HttpStatus.CONFLICT, "Only approved, unarchived vehicles outside rentals and maintenance can be toggled");
        }
        if ("INACTIVE".equals(v.getStatus()) && !"AVAILABLE".equals(next)) {
            throw new ApiException(HttpStatus.CONFLICT, "Activate this vehicle before changing its operational status");
        }
        if ("AVAILABLE".equals(next) && "INACTIVE".equals(v.getStatus())) {
            if (v.isArchived() || !"APPROVED".equals(v.getApprovalStatus())) {
                throw new ApiException(HttpStatus.CONFLICT, "Activation requires an approved, unarchived vehicle");
            }
            LocalDate today = LocalDate.now(IST);
            try {
                if (LocalDate.parse(v.getRegistrationExpiry()).isBefore(today)
                        || LocalDate.parse(v.getInsuranceExpiry()).isBefore(today)) {
                    throw new ApiException(HttpStatus.CONFLICT, "Renew registration and insurance before activation");
                }
            } catch (java.time.format.DateTimeParseException e) {
                throw new ApiException(HttpStatus.CONFLICT, "Valid registration and insurance expiry dates are required");
            }
            boolean maintenance = maintenanceRepository.findByVehicleIdOrderByCreatedAtDesc(v.getId()).stream()
                    .anyMatch(m -> Set.of("IN_PROGRESS", "EMERGENCY", "OVERDUE").contains(m.getStatus())
                            || ("SCHEDULED".equals(m.getStatus()) && m.getScheduledDate() != null && m.getScheduledDate().startsWith(today.toString())));
            if (maintenance) throw new ApiException(HttpStatus.CONFLICT, "Vehicle is blocked for maintenance");
        }
        v.setStatus(next);
    }

    private static List<Object> identityFields(VehicleEntity v) {
        return Arrays.asList(v.getBrand(), v.getModel(), v.getYear(), v.getCategory(), v.getFuelType(),
                v.getTransmission(), v.getSeatingCapacity(), v.getRegistrationNumber(), v.getRegistrationDate(),
                v.getRegistrationExpiry(), v.getRegistrationState(), v.getRegistrationAuthority());
    }

    private static final Set<String> SAFETY_FEATURES = Set.of("ABS", "Airbags", "ADAS", "Traction Control",
            "Stability Control", "ISOFIX", "Parking Sensors", "Rear Camera", "360 Camera",
            "Blind Spot Monitoring", "Switchable ABS", "Cornering ABS", "ABS + 6 Airbags", "LaneWatch");

    private void applySpecifications(VehicleEntity v, Map<String, Object> payload, boolean partial) {
        if (!partial || payload.containsKey("year")) v.setYear(integerField(payload, "year", 1995, LocalDate.now(IST).getYear() + 1));
        if (!partial || payload.containsKey("category")) v.setCategory(choice(payload, "category", Set.of("CAR", "BIKE", "SCOOTER", "SUV", "LUXURY", "EV", "ELECTRIC", "VAN", "PICKUP", "COMMERCIAL")));
        if (!partial || payload.containsKey("fuelType")) v.setFuelType(choice(payload, "fuelType", Set.of("PETROL", "DIESEL", "ELECTRIC", "HYBRID", "CNG")));
        if (!partial || payload.containsKey("transmission")) v.setTransmission(choice(payload, "transmission", Set.of("MANUAL", "AUTOMATIC", "CVT")));
        if ("ELECTRIC".equals(v.getFuelType())) {
            if (payload.get("engineCapacityCc") != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Electric vehicles do not have an engine displacement");
            }
            v.setEngineCapacityCc(null);
        } else if (payload.containsKey("engineCapacityCc")) {
            v.setEngineCapacityCc(payload.get("engineCapacityCc") == null ? null : integerField(payload, "engineCapacityCc", 1, 20000));
        }
        if (payload.containsKey("luggageCapacityLitres")) {
            v.setLuggageCapacityLitres(payload.get("luggageCapacityLitres") == null ? null : integerField(payload, "luggageCapacityLitres", 0, 30000));
        }
        if (payload.containsKey("mileageKmpl")) {
            if (!(payload.get("mileageKmpl") instanceof Number number)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Mileage must be numeric");
            }
            BigDecimal mileage = new BigDecimal(number.toString());
            if (mileage.signum() <= 0 || mileage.stripTrailingZeros().scale() > 2 || mileage.compareTo(BigDecimal.valueOf(10000)) > 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Mileage must be positive, at most 10000 and have up to two decimal places");
            }
            v.setMileageKmpl(mileage);
        }
        if (payload.containsKey("safetyFeatures")) {
            if (!(payload.get("safetyFeatures") instanceof List<?> selected) || selected.size() > SAFETY_FEATURES.size()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid safety features");
            }
            Set<String> features = new LinkedHashSet<>(jsonHelper.readStringList(v.getFeaturesJson()));
            features.removeAll(SAFETY_FEATURES);
            for (Object item : selected) {
                if (!(item instanceof String feature) || !SAFETY_FEATURES.contains(feature) || !features.add(feature)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown or duplicate safety feature");
                }
            }
            v.setFeaturesJson(jsonHelper.toJson(features));
        }
        if (!partial || payload.containsKey("seatingCapacity")) v.setSeatingCapacity(integerField(payload, "seatingCapacity", 1, 20));
    }

    private void applyValidatedPricing(VehicleEntity v, Map<?, ?> pricing) {
        try {
            applyPricingMap(v, pricing);
        } catch (NumberFormatException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid rental pricing");
        }
        BigDecimal daily = v.getDailyRate();
        if (daily.signum() <= 0 || daily.stripTrailingZeros().scale() > 2
                || daily.compareTo(new BigDecimal("416666666.66")) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a positive daily price with at most two decimal places");
        }
    }

    @SuppressWarnings("unchecked")
    private void applyPricingMap(VehicleEntity v, Object pricingObj) {
        if (!(pricingObj instanceof Map<?, ?> map)) {
            if (v.getDailyRate() == null) {
                v.setDailyRate(new BigDecimal("2500"));
                v.setHourlyRate(new BigDecimal("350"));
                v.setWeeklyRate(new BigDecimal("15500"));
                v.setMonthlyRate(new BigDecimal("55000"));
            }
            return;
        }
        Map<String, Object> p = (Map<String, Object>) map;
        BigDecimal daily = p.containsKey("dailyRate") ? new BigDecimal(String.valueOf(p.get("dailyRate")))
                : (v.getDailyRate() != null ? v.getDailyRate() : new BigDecimal("2500"));
        v.setDailyRate(daily);
        if (v.getHourlyRate() == null || p.containsKey("hourlyRate")) v.setHourlyRate(p.containsKey("hourlyRate") ? new BigDecimal(String.valueOf(p.get("hourlyRate"))) : daily.divide(BigDecimal.valueOf(8), 0, java.math.RoundingMode.HALF_UP));
        if (v.getWeeklyRate() == null || p.containsKey("weeklyRate")) v.setWeeklyRate(p.containsKey("weeklyRate") ? new BigDecimal(String.valueOf(p.get("weeklyRate"))) : daily.multiply(new BigDecimal("6.2")));
        if (v.getMonthlyRate() == null || p.containsKey("monthlyRate")) v.setMonthlyRate(p.containsKey("monthlyRate") ? new BigDecimal(String.valueOf(p.get("monthlyRate"))) : daily.multiply(new BigDecimal("23")));
        if (p.containsKey("securityDeposit")) v.setSecurityDeposit(new BigDecimal(String.valueOf(p.get("securityDeposit"))));
        if (p.containsKey("weekendMultiplier")) v.setWeekendMultiplier(new BigDecimal(String.valueOf(p.get("weekendMultiplier"))));
        if (p.containsKey("seasonalMultiplier")) v.setSeasonalMultiplier(new BigDecimal(String.valueOf(p.get("seasonalMultiplier"))));
        if (p.containsKey("discountPercent")) v.setDiscountPercent(Integer.parseInt(String.valueOf(p.get("discountPercent"))));
        if (p.containsKey("minRentalHours")) v.setMinRentalHours(Integer.parseInt(String.valueOf(p.get("minRentalHours"))));
        if (p.containsKey("maxRentalDays")) v.setMaxRentalDays(Integer.parseInt(String.valueOf(p.get("maxRentalDays"))));
        if (p.containsKey("extraKmRate")) v.setExtraKmRate(new BigDecimal(String.valueOf(p.get("extraKmRate"))));
        if (p.containsKey("includedKmPerDay")) v.setIncludedKmPerDay(Integer.parseInt(String.valueOf(p.get("includedKmPerDay"))));
    }

    private static String compactNumber(String raw) {
        return raw.replace(" ", "").replace("-", "").toUpperCase(Locale.ROOT);
    }

    private String registrationNumber(Object value, String currentId) {
        if (!(value instanceof String raw) || !raw.trim().matches("[a-zA-Z0-9 -]{4,32}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid registration number");
        }
        String number = compactNumber(raw);
        if (number.length() < 4 || !number.matches(".*[0-9].*") || !number.matches(".*[A-Z].*")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration must include letters and digits");
        }
        if (vehicleRepository.findIdsByRegistration(number).stream().anyMatch(id -> !id.equals(currentId))) {
            throw new ApiException(HttpStatus.CONFLICT, "Vehicle with this registration number already exists");
        }
        return number;
    }

    private static String requiredText(Map<String, Object> fields, String key, int min, int max) {
        if (!(fields.get(key) instanceof String text) || text.isBlank()
                || text.trim().length() < min || text.trim().length() > max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid " + key);
        }
        return text.trim();
    }

    private static String choice(Map<String, Object> fields, String key, Set<String> allowed) {
        String value = requiredText(fields, key, 1, 24).toUpperCase(Locale.ROOT);
        if (!allowed.contains(value)) throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid " + key);
        return value;
    }

    private static int integerField(Map<String, Object> fields, String key, int min, int max) {
        try {
            int value = Integer.parseInt(String.valueOf(fields.get(key)));
            if (value >= min && value <= max) return value;
        } catch (NumberFormatException ignored) {
            // Report malformed and out-of-range input consistently.
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, key + " must be an integer between " + min + " and " + max);
    }

    private void enforceVehicleMutationAccess(VehicleEntity v, UserPrincipal principal) {
        if (identityService.isStaffOrAdmin(principal)) return;
        String ownerId = identityService.resolveOwnerId(principal);
        if (!v.getOwnerId().equals(ownerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only manage vehicles belonging to your account");
        }
    }

    private boolean matchesSearch(VehicleEntity v, String query) {
        if (query == null || query.isBlank()) return true;
        String[] tokens = query.trim().toLowerCase().split("\\s+");
        List<String> fields = List.of(v.getName(), v.getBrand(), v.getModel(), v.getCategory(), v.getLocationName(), v.getCity())
                .stream().map(String::toLowerCase).toList();
        for (String t : tokens) {
            if (fields.stream().noneMatch(f -> f.contains(t))) return false;
        }
        return true;
    }

    private Set<String> splitUpperSet(String raw) {
        if (raw == null || raw.isBlank() || "ALL".equalsIgnoreCase(raw)) return Set.of();
        Set<String> set = new HashSet<>();
        for (String s : raw.split(",")) {
            if (!s.isBlank()) set.add(s.trim().toUpperCase());
        }
        return set;
    }

    private Set<String> splitLowerSet(String raw) {
        if (raw == null || raw.isBlank() || "ALL".equalsIgnoreCase(raw)) return Set.of();
        Set<String> set = new HashSet<>();
        for (String s : raw.split(",")) {
            if (!s.isBlank()) set.add(s.trim().toLowerCase());
        }
        return set;
    }

    private Instant parseInstantSafe(String iso) {
        if (iso == null || iso.isBlank()) return null;
        try {
            return Instant.parse(iso);
        } catch (Exception e) {
            try {
                return LocalDate.parse(iso.substring(0, 10)).atStartOfDay(IST).toInstant();
            } catch (Exception ex) {
                return null;
            }
        }
    }
}
