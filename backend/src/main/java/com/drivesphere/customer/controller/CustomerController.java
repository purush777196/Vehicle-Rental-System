package com.drivesphere.customer.controller;

import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.common.dto.DomainDtos.*;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.customer.model.CustomerAddressEntity;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerAddressRepository;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.engagement.model.FavoriteEntity;
import com.drivesphere.engagement.model.VehicleViewHistoryEntity;
import com.drivesphere.engagement.repository.FavoriteRepository;
import com.drivesphere.engagement.repository.VehicleViewHistoryRepository;
import com.drivesphere.finance.model.PaymentEntity;
import com.drivesphere.finance.repository.PaymentRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import com.drivesphere.vehicle.service.VehicleCatalogService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {

    private static final Set<String> ALLOWED_LICENCE_MIMES = Set.of("image/jpeg", "image/png", "application/pdf");
    private static final long MAX_FILE_BYTES = 5L * 1024L * 1024L;
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final IdentityService identityService;
    private final CustomerProfileRepository customerRepo;
    private final CustomerAddressRepository addressRepo;
    private final FavoriteRepository favoriteRepo;
    private final VehicleViewHistoryRepository viewHistoryRepo;
    private final VehicleRepository vehicleRepo;
    private final VehicleCatalogService catalogService;
    private final BookingRepository bookingRepo;
    private final PaymentRepository paymentRepo;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public CustomerController(
            IdentityService identityService,
            CustomerProfileRepository customerRepo,
            CustomerAddressRepository addressRepo,
            FavoriteRepository favoriteRepo,
            VehicleViewHistoryRepository viewHistoryRepo,
            VehicleRepository vehicleRepo,
            VehicleCatalogService catalogService,
            BookingRepository bookingRepo,
            PaymentRepository paymentRepo,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.identityService = identityService;
        this.customerRepo = customerRepo;
        this.addressRepo = addressRepo;
        this.favoriteRepo = favoriteRepo;
        this.viewHistoryRepo = viewHistoryRepo;
        this.vehicleRepo = vehicleRepo;
        this.catalogService = catalogService;
        this.bookingRepo = bookingRepo;
        this.paymentRepo = paymentRepo;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('CUSTOMER')")
    public CustomerProfileDto getMyProfile(@AuthenticationPrincipal UserPrincipal principal) {
        return mapper.toCustomerDto(identityService.requireCustomerProfile(principal));
    }

    @PutMapping("/me")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public CustomerProfileDto updateMyProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, String> payload
    ) {
        CustomerProfileEntity c = identityService.requireCustomerProfile(principal);
        if (payload.containsKey("name") && !payload.get("name").isBlank()) c.setName(payload.get("name").trim());
        if (payload.containsKey("phone") && !payload.get("phone").isBlank()) c.setPhone(payload.get("phone").trim());
        if (payload.containsKey("dateOfBirth")) c.setDateOfBirth(payload.get("dateOfBirth"));
        if (payload.containsKey("address")) c.setAddress(payload.get("address"));
        if (payload.containsKey("city")) c.setCity(payload.get("city"));
        if (payload.containsKey("state")) c.setState(payload.get("state"));
        if (payload.containsKey("pinCode")) {
            String pin = payload.get("pinCode");
            if (pin != null && !pin.matches("^[1-9]\\d{5}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid 6-digit Indian PIN code");
            }
            c.setPinCode(pin);
        }
        if (payload.containsKey("emergencyContactName")) c.setEmergencyContactName(payload.get("emergencyContactName"));
        if (payload.containsKey("emergencyContactPhone")) c.setEmergencyContactPhone(payload.get("emergencyContactPhone"));
        return mapper.toCustomerDto(customerRepo.save(c));
    }

    @PostMapping(value = "/me/driving-licence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public CustomerProfileDto submitDrivingLicence(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam String licenceNumber,
            @RequestParam String issueDate,
            @RequestParam String expiryDate,
            @RequestParam String category,
            @RequestPart MultipartFile frontDocument,
            @RequestPart MultipartFile backDocument
    ) {
        validateFile(frontDocument, "Front document");
        validateFile(backDocument, "Back document");
        String today = LocalDate.now().toString();
        if (expiryDate.compareTo(today) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Driving licence is expired. Expiry date must be in the future.");
        }

        CustomerProfileEntity c = identityService.requireCustomerProfile(principal);
        c.setDrivingLicenceNumber(licenceNumber.trim().toUpperCase());
        c.setDrivingLicenceIssueDate(issueDate);
        c.setDrivingLicenceExpiry(expiryDate);
        c.setDrivingLicenceCategory(category);
        c.setLicencePreviewLabel(frontDocument.getOriginalFilename());
        c.setLicenceBackLabel(backDocument.getOriginalFilename());
        c.setVerificationStatus("PENDING");
        c.setVerificationSubmittedAt(today);
        c.setVerificationRejectionReason(null);
        return mapper.toCustomerDto(customerRepo.save(c));
    }

    @GetMapping("/me/addresses")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<SavedAddressDto> listAddresses(@AuthenticationPrincipal UserPrincipal principal) {
        String customerId = identityService.resolveCustomerId(principal);
        return addressRepo.findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(customerId)
                .stream().map(mapper::toAddressDto).toList();
    }

    @PostMapping("/me/addresses")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public SavedAddressDto createAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> body
    ) {
        String customerId = identityService.resolveCustomerId(principal);
        String line = String.valueOf(body.getOrDefault("addressLine", "")).trim();
        String city = String.valueOf(body.getOrDefault("city", "")).trim();
        String state = String.valueOf(body.getOrDefault("state", "")).trim();
        String pin = String.valueOf(body.getOrDefault("pinCode", "")).trim();
        String label = String.valueOf(body.getOrDefault("label", "HOME")).trim().toUpperCase();
        String landmark = body.get("landmark") == null ? null : String.valueOf(body.get("landmark")).trim();
        boolean makeDefault = Boolean.parseBoolean(String.valueOf(body.getOrDefault("isDefault", false)));

        validateAddressFields(line, city, state, pin);

        List<CustomerAddressEntity> existing = addressRepo.findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(customerId);
        boolean dup = existing.stream().anyMatch(a ->
                a.getAddressLine().equalsIgnoreCase(line)
                        && a.getCity().equalsIgnoreCase(city)
                        && a.getPinCode().equals(pin)
        );
        if (dup) {
            throw new ApiException(HttpStatus.CONFLICT, "This address is already saved.");
        }

        if (existing.isEmpty()) makeDefault = true;
        if (makeDefault) {
            existing.forEach(a -> a.setDefault(false));
            addressRepo.saveAll(existing);
        }

        CustomerAddressEntity addr = new CustomerAddressEntity();
        addr.setId("addr-" + UUID.randomUUID().toString().substring(0, 8));
        addr.setCustomerId(customerId);
        addr.setLabel(Set.of("HOME", "WORK", "OTHER").contains(label) ? label : "OTHER");
        addr.setAddressLine(line);
        addr.setCity(city);
        addr.setState(state);
        addr.setPinCode(pin);
        addr.setLandmark(landmark);
        addr.setDefault(makeDefault);
        return mapper.toAddressDto(addressRepo.save(addr));
    }

    @PutMapping("/me/addresses/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public SavedAddressDto updateAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        String customerId = identityService.resolveCustomerId(principal);
        CustomerAddressEntity addr = addressRepo.findByIdAndCustomerId(id, customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Address not found"));
        String line = String.valueOf(body.getOrDefault("addressLine", addr.getAddressLine())).trim();
        String city = String.valueOf(body.getOrDefault("city", addr.getCity())).trim();
        String state = String.valueOf(body.getOrDefault("state", addr.getState())).trim();
        String pin = String.valueOf(body.getOrDefault("pinCode", addr.getPinCode())).trim();
        validateAddressFields(line, city, state, pin);

        addr.setAddressLine(line);
        addr.setCity(city);
        addr.setState(state);
        addr.setPinCode(pin);
        if (body.containsKey("label")) addr.setLabel(String.valueOf(body.get("label")).toUpperCase());
        if (body.containsKey("landmark")) addr.setLandmark(body.get("landmark") == null ? null : String.valueOf(body.get("landmark")));
        if (Boolean.parseBoolean(String.valueOf(body.getOrDefault("isDefault", false)))) {
            List<CustomerAddressEntity> all = addressRepo.findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(customerId);
            all.forEach(a -> a.setDefault(a.getId().equals(id)));
            addressRepo.saveAll(all);
        }
        return mapper.toAddressDto(addressRepo.save(addr));
    }

    @PatchMapping("/me/addresses/{id}/default")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public SavedAddressDto setDefaultAddress(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String id
    ) {
        String customerId = identityService.resolveCustomerId(principal);
        CustomerAddressEntity target = addressRepo.findByIdAndCustomerId(id, customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Address not found"));
        List<CustomerAddressEntity> all = addressRepo.findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(customerId);
        all.forEach(a -> a.setDefault(a.getId().equals(id)));
        addressRepo.saveAll(all);
        target.setDefault(true);
        return mapper.toAddressDto(target);
    }

    @DeleteMapping("/me/addresses/{id}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void deleteAddress(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String id) {
        String customerId = identityService.resolveCustomerId(principal);
        CustomerAddressEntity target = addressRepo.findByIdAndCustomerId(id, customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Address not found"));
        boolean wasDefault = target.isDefault();
        addressRepo.delete(target);
        if (wasDefault) {
            List<CustomerAddressEntity> remaining = addressRepo.findByCustomerIdOrderByIsDefaultDescUpdatedAtDesc(customerId);
            if (!remaining.isEmpty()) {
                remaining.get(0).setDefault(true);
                addressRepo.save(remaining.get(0));
            }
        }
    }

    @GetMapping("/me/favorites")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<VehicleDto> getFavorites(@AuthenticationPrincipal UserPrincipal principal) {
        String customerId = identityService.resolveCustomerId(principal);
        List<FavoriteEntity> favs = favoriteRepo.findByCustomerIdOrderByCreatedAtDesc(customerId);
        List<VehicleDto> res = new ArrayList<>();
        for (FavoriteEntity fav : favs) {
            vehicleRepo.findById(fav.getVehicleId())
                    .filter(catalogService::isApprovedActive)
                    .map(mapper::toVehicleDto)
                    .ifPresent(res::add);
        }
        return res;
    }

    @PostMapping("/me/favorites/{vehicleId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void addFavorite(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String vehicleId) {
        String customerId = identityService.resolveCustomerId(principal);
        vehicleRepo.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        FavoriteEntity.FavoriteId fid = new FavoriteEntity.FavoriteId(customerId, vehicleId);
        if (!favoriteRepo.existsById(fid)) {
            FavoriteEntity fav = new FavoriteEntity();
            fav.setCustomerId(customerId);
            fav.setVehicleId(vehicleId);
            favoriteRepo.save(fav);
        }
    }

    @DeleteMapping("/me/favorites/{vehicleId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void removeFavorite(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String vehicleId) {
        String customerId = identityService.resolveCustomerId(principal);
        favoriteRepo.deleteByCustomerIdAndVehicleId(customerId, vehicleId);
    }

    @GetMapping("/me/recently-viewed")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<VehicleDto> getRecentlyViewed(@AuthenticationPrincipal UserPrincipal principal) {
        String customerId = identityService.resolveCustomerId(principal);
        return viewHistoryRepo.findByCustomerIdOrderByViewedAtDesc(customerId).stream()
                .limit(10)
                .map(h -> vehicleRepo.findById(h.getVehicleId()).orElse(null))
                .filter(v -> v != null && catalogService.isApprovedActive(v))
                .map(mapper::toVehicleDto)
                .toList();
    }

    @PostMapping("/me/recently-viewed/{vehicleId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void recordVehicleView(@AuthenticationPrincipal UserPrincipal principal, @PathVariable String vehicleId) {
        String customerId = identityService.resolveCustomerId(principal);
        if (!vehicleRepo.existsById(vehicleId)) return;
        VehicleViewHistoryEntity entry = viewHistoryRepo.findByCustomerIdAndVehicleId(customerId, vehicleId)
                .orElseGet(() -> {
                    VehicleViewHistoryEntity v = new VehicleViewHistoryEntity();
                    v.setId("vh-" + UUID.randomUUID().toString().substring(0, 8));
                    v.setCustomerId(customerId);
                    v.setVehicleId(vehicleId);
                    return v;
                });
        entry.setViewedAt(Instant.now());
        viewHistoryRepo.save(entry);
    }

    @DeleteMapping("/me/recently-viewed")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void clearViewingHistory(@AuthenticationPrincipal UserPrincipal principal) {
        String customerId = identityService.resolveCustomerId(principal);
        viewHistoryRepo.deleteByCustomerId(customerId);
    }

    @GetMapping("/me/recommendations")
    @PreAuthorize("hasRole('CUSTOMER')")
    public Map<String, Object> getRecommendations(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "6") int limit
    ) {
        String customerId = identityService.resolveCustomerId(principal);
        List<BookingEntity> bookings = bookingRepo.findByCustomerIdOrderByCreatedAtDesc(customerId);
        Set<String> favIds = new HashSet<>(
                favoriteRepo.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                        .map(FavoriteEntity::getVehicleId).toList()
        );
        Set<String> preferredCategories = new HashSet<>();
        bookings.forEach(b -> preferredCategories.add(b.getVehicleCategory()));
        List<VehicleEntity> candidates = vehicleRepo.findAll().stream()
                .filter(v -> catalogService.isApprovedActive(v) && "AVAILABLE".equalsIgnoreCase(v.getStatus()))
                .toList();
        boolean fallbackPopular = bookings.isEmpty() && favIds.isEmpty();

        List<Map<String, Object>> items = candidates.stream()
                .sorted(Comparator.comparingInt((VehicleEntity v) -> {
                    int score = v.getTotalTrips();
                    if (preferredCategories.contains(v.getCategory())) score += 100;
                    if (favIds.contains(v.getId())) score += 40;
                    return -score;
                }))
                .limit(Math.max(1, Math.min(limit, 12)))
                .map(v -> Map.<String, Object>of(
                        "vehicle", mapper.toVehicleDto(v),
                        "reason", fallbackPopular ? "Popular on DriveSphere"
                                : (preferredCategories.contains(v.getCategory()) ? "Matches your " + v.getCategory() + " preference" : "Top-rated pick for you"),
                        "score", v.getTotalTrips()
                ))
                .toList();
        return Map.of("items", items, "isFallbackPopular", fallbackPopular);
    }

    @GetMapping("/me/analytics")
    @PreAuthorize("hasRole('CUSTOMER')")
    public Map<String, Object> getCustomerAnalytics(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "YEARLY") String period
    ) {
        String customerId = identityService.resolveCustomerId(principal);
        int days = "MONTHLY".equalsIgnoreCase(period) ? 30 : ("QUARTERLY".equalsIgnoreCase(period) ? 90 : 365);
        Instant cutoff = Instant.now().minus(days, ChronoUnit.DAYS);

        List<BookingEntity> bookings = bookingRepo.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .filter(b -> !b.getPickupDate().isBefore(cutoff))
                .toList();
        List<PaymentEntity> payments = paymentRepo.findByCustomerIdOrderByCreatedAtDesc(customerId);

        int completed = 0;
        int cancelled = 0;
        int totalDays = 0;
        BigDecimal totalExpenses = BigDecimal.ZERO;
        BigDecimal totalDiscounts = BigDecimal.ZERO;
        BigDecimal totalRefunds = BigDecimal.ZERO;
        int activeExpenseCount = 0;

        Map<String, Integer> statusCounts = new LinkedHashMap<>();
        Map<String, BigDecimal> monthlyExpenseMap = new TreeMap<>();
        Map<String, Integer> catBookings = new LinkedHashMap<>();
        Map<String, Map<String, Object>> vehicleAgg = new LinkedHashMap<>();
        List<Map<String, Object>> expenseRows = new ArrayList<>();

        DateTimeFormatter monthKeyFmt = DateTimeFormatter.ofPattern("yyyy-MM").withZone(IST);

        for (BookingEntity b : bookings) {
            statusCounts.merge(b.getStatus(), 1, Integer::sum);
            catBookings.merge(b.getVehicleCategory(), 1, Integer::sum);
            if ("COMPLETED".equals(b.getStatus())) completed++;
            if ("CANCELLED".equals(b.getStatus())) cancelled++;

            boolean excluded = Set.of("CANCELLED", "REJECTED", "NO_SHOW").contains(b.getStatus());
            BigDecimal refundAmt = b.getRefundAmount() != null ? b.getRefundAmount()
                    : ("REFUNDED".equals(b.getPaymentStatus()) ? b.getTotalAmount() : BigDecimal.ZERO);
            totalRefunds = totalRefunds.add(refundAmt);

            BigDecimal netExpense = excluded
                    ? (b.getCancellationFeeAmount() != null ? b.getCancellationFeeAmount() : BigDecimal.ZERO)
                    : b.getTotalAmount();

            int rentalDays = Math.max(1, (int) Math.ceil(java.time.Duration.between(b.getPickupDate(), b.getReturnDate()).toHours() / 24.0));
            if (!excluded) {
                totalExpenses = totalExpenses.add(netExpense);
                totalDiscounts = totalDiscounts.add(b.getDiscountAmount());
                totalDays += rentalDays;
                activeExpenseCount++;

                vehicleAgg.compute(b.getVehicleId(), (k, v) -> {
                    Map<String, Object> m = v != null ? v : new LinkedHashMap<>();
                    m.put("vehicleId", b.getVehicleId());
                    m.put("vehicleName", b.getVehicleName());
                    m.put("vehicleCategory", b.getVehicleCategory());
                    m.put("vehicleRegistration", b.getVehicleRegistration());
                    m.put("rentalsCount", ((int) m.getOrDefault("rentalsCount", 0)) + 1);
                    m.put("totalDays", ((int) m.getOrDefault("totalDays", 0)) + rentalDays);
                    m.put("totalSpend", ((BigDecimal) m.getOrDefault("totalSpend", BigDecimal.ZERO)).add(netExpense));
                    m.put("lastRentedAt", b.getPickupDate().toString());
                    return m;
                });
            }

            String mk = monthKeyFmt.format(b.getPickupDate());
            monthlyExpenseMap.merge(mk, netExpense, BigDecimal::add);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", b.getId());
            row.put("referenceCode", b.getReferenceCode());
            row.put("vehicleId", b.getVehicleId());
            row.put("vehicleName", b.getVehicleName());
            row.put("vehicleCategory", b.getVehicleCategory());
            row.put("vehicleRegistration", b.getVehicleRegistration());
            row.put("pickupDate", b.getPickupDate().toString());
            row.put("returnDate", b.getReturnDate().toString());
            row.put("rentalDays", rentalDays);
            row.put("status", b.getStatus());
            row.put("paymentStatus", b.getPaymentStatus());
            row.put("baseAndExtras", b.getBaseAmount().add(b.getAddonsAmount()).add(b.getInsuranceAmount()));
            row.put("discountAmount", b.getDiscountAmount());
            row.put("taxAmount", b.getTaxAmount());
            row.put("grossAmount", b.getTotalAmount());
            row.put("refundedAmount", refundAmt);
            row.put("netExpense", netExpense);
            row.put("couponCode", b.getCouponCode());
            expenseRows.add(row);
        }

        BigDecimal avgCost = activeExpenseCount > 0
                ? totalExpenses.divide(BigDecimal.valueOf(activeExpenseCount), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<Map<String, Object>> monthlyExpenses = monthlyExpenseMap.entrySet().stream()
                .map(e -> Map.<String, Object>of("monthKey", e.getKey(), "monthLabel", e.getKey(), "expense", e.getValue(), "discounts", BigDecimal.ZERO, "refunds", BigDecimal.ZERO, "bookingsCount", 1))
                .toList();
        List<Map<String, Object>> statusDistribution = statusCounts.entrySet().stream()
                .map(e -> Map.<String, Object>of("status", e.getKey(), "label", e.getKey(), "count", e.getValue(), "color", "#2563EB"))
                .toList();
        List<Map<String, Object>> categoryUsage = catBookings.entrySet().stream()
                .map(e -> Map.<String, Object>of("category", e.getKey(), "label", e.getKey(), "bookingsCount", e.getValue(), "rentalDays", e.getValue(), "expense", BigDecimal.ZERO))
                .toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("period", period.toUpperCase());
        res.put("totalBookings", bookings.size());
        res.put("completedRentals", completed);
        res.put("cancelledBookings", cancelled);
        res.put("totalRentalExpenses", totalExpenses);
        res.put("averageRentalCost", avgCost);
        res.put("totalRentalDays", totalDays);
        res.put("totalDiscountsSaved", totalDiscounts);
        res.put("totalRefundedAmount", totalRefunds);
        res.put("monthlyExpenses", monthlyExpenses);
        res.put("statusDistribution", statusDistribution);
        res.put("categoryUsage", categoryUsage);
        res.put("frequentVehicles", vehicleAgg.values().stream().limit(5).toList());
        res.put("expenseRows", expenseRows);
        res.put("paymentsCount", payments.size());
        return res;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'BOOKING_MANAGER', 'OPERATIONS_STAFF', 'CUSTOMER_SUPPORT', 'FINANCE_MANAGER', 'ANALYTICS_MANAGER')")
    public List<CustomerProfileDto> listCustomers() {
        return customerRepo.findAll().stream().map(mapper::toCustomerDto).toList();
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'OPERATIONS_STAFF')")
    @Transactional
    public CustomerProfileDto updateCustomerAdmin(@PathVariable String id, @RequestBody Map<String, String> patch) {
        CustomerProfileEntity c = customerRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Customer not found"));
        if (patch.containsKey("verificationStatus")) {
            c.setVerificationStatus(patch.get("verificationStatus"));
            c.setVerificationReviewedAt(LocalDate.now().toString());
        }
        if (patch.containsKey("verificationRejectionReason")) {
            c.setVerificationRejectionReason(patch.get("verificationRejectionReason"));
        }
        if (patch.containsKey("status")) c.setStatus(patch.get("status"));
        return mapper.toCustomerDto(customerRepo.save(c));
    }

    private void validateFile(MultipartFile file, String label) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, label + " is empty or missing");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, label + " exceeds 5 MB limit");
        }
        String ct = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        boolean validExt = name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png") || name.endsWith(".pdf");
        if (!ALLOWED_LICENCE_MIMES.contains(ct) && !validExt) {
            throw new ApiException(HttpStatus.BAD_REQUEST, label + " must be JPG, PNG, or PDF");
        }
    }

    private void validateAddressFields(String line, String city, String state, String pin) {
        if (line.length() < 5 || city.length() < 2 || state.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Address line, city, and state are required");
        }
        if (!pin.matches("^[1-9]\\d{5}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid 6-digit Indian PIN code");
        }
    }
}
