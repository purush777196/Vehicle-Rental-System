package com.drivesphere.engagement.controller;

import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.common.dto.DomainDtos.*;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.engagement.model.*;
import com.drivesphere.engagement.repository.*;
import com.drivesphere.vehicle.repository.VehicleRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class EngagementController {

    private final CouponRepository couponRepo;
    private final CouponUsageRepository couponUsageRepo;
    private final LoyaltyRewardRepository rewardRepo;
    private final LoyaltyTransactionRepository loyaltyTxRepo;
    private final RedeemedRewardVoucherRepository voucherRepo;
    private final ReviewRepository reviewRepo;
    private final BookingRepository bookingRepo;
    private final VehicleRepository vehicleRepo;
    private final NotificationRepository notificationRepo;
    private final NotificationPreferenceRepository prefRepo;
    private final IdentityService identityService;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public EngagementController(
            CouponRepository couponRepo,
            CouponUsageRepository couponUsageRepo,
            LoyaltyRewardRepository rewardRepo,
            LoyaltyTransactionRepository loyaltyTxRepo,
            RedeemedRewardVoucherRepository voucherRepo,
            ReviewRepository reviewRepo,
            BookingRepository bookingRepo,
            VehicleRepository vehicleRepo,
            NotificationRepository notificationRepo,
            NotificationPreferenceRepository prefRepo,
            IdentityService identityService,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.couponRepo = couponRepo;
        this.couponUsageRepo = couponUsageRepo;
        this.rewardRepo = rewardRepo;
        this.loyaltyTxRepo = loyaltyTxRepo;
        this.voucherRepo = voucherRepo;
        this.reviewRepo = reviewRepo;
        this.bookingRepo = bookingRepo;
        this.vehicleRepo = vehicleRepo;
        this.notificationRepo = notificationRepo;
        this.prefRepo = prefRepo;
        this.identityService = identityService;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @GetMapping("/promotions/coupons")
    public List<CouponDto> listCoupons() {
        return couponRepo.findAll().stream().map(mapper::toCouponDto).toList();
    }

    @PostMapping("/promotions/coupons/validate")
    public Map<String, Object> validateCoupon(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String code = String.valueOf(body.getOrDefault("code", "")).trim().toUpperCase();
        Object rawAmt = body.containsKey("orderAmount") ? body.get("orderAmount") : body.getOrDefault("subtotalBeforeDiscount", "0");
        BigDecimal subtotal = new BigDecimal(String.valueOf(rawAmt));
        CouponEntity coupon = couponRepo.findByCodeIgnoreCase(code).orElse(null);
        if (coupon == null) {
            String msg = "Coupon \"" + code + "\" is invalid or does not exist.";
            return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
        }
        if (!coupon.isActive()) {
            String msg = "Coupon " + coupon.getCode() + " is currently inactive.";
            return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
        }
        String today = LocalDate.now().toString();
        if (coupon.getValidUntil().compareTo(today) < 0) {
            String msg = "Coupon " + coupon.getCode() + " has expired.";
            return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
        }
        if (coupon.getUsageCount() >= coupon.getUsageLimit()) {
            String msg = "Coupon usage limit reached.";
            return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
        }
        if (subtotal.compareTo(coupon.getMinOrderAmount()) < 0) {
            String msg = "Minimum order amount ₹" + coupon.getMinOrderAmount() + " required";
            return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
        }
        if (principal != null && principal.role() == Role.CUSTOMER) {
            String custId = identityService.resolveCustomerId(principal);
            if (couponUsageRepo.existsByCustomerIdAndCouponCodeIgnoreCase(custId, code)) {
                String msg = "Coupon already used on your account";
                return Map.of("valid", false, "discountAmount", 0, "error", msg, "message", msg);
            }
        }
        BigDecimal discount = "PERCENT".equalsIgnoreCase(coupon.getDiscountType())
                ? subtotal.multiply(coupon.getDiscountValue()).divide(new BigDecimal("100"), 0, RoundingMode.HALF_UP)
                : coupon.getDiscountValue();
        discount = discount.min(coupon.getMaxDiscount()).min(subtotal);

        return Map.of("valid", true, "coupon", mapper.toCouponDto(coupon), "discountAmount", discount);
    }

    @GetMapping("/customers/me/coupons/history")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<CouponUsageEntity> listCouponHistory(@AuthenticationPrincipal UserPrincipal principal) {
        return couponUsageRepo.findByCustomerIdOrderByUsedAtDesc(identityService.resolveCustomerId(principal));
    }

    @GetMapping("/loyalty/rewards")
    public List<LoyaltyRewardEntity> listRewards() {
        return rewardRepo.findByActiveTrueOrderByPointsCostAsc();
    }

    @GetMapping("/customers/me/loyalty")
    @PreAuthorize("hasRole('CUSTOMER')")
    public Map<String, Object> getCustomerLoyalty(@AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        List<LoyaltyTransactionEntity> txs = loyaltyTxRepo.findByCustomerIdOrderByCreatedAtDesc(custId);
        List<RedeemedRewardVoucherEntity> vouchers = voucherRepo.findByCustomerIdOrderByRedeemedAtDesc(custId);
        int earned = txs.stream().filter(t -> "EARNED".equals(t.getType()) || "BONUS".equals(t.getType()))
                .mapToInt(LoyaltyTransactionEntity::getPoints).sum();
        int redeemed = txs.stream().filter(t -> "REDEEMED".equals(t.getType()) || "EXPIRED".equals(t.getType()))
                .mapToInt(t -> Math.abs(t.getPoints())).sum();
        int available = Math.max(0, earned - redeemed);
        String tier = earned >= 7000 ? "PLATINUM" : (earned >= 3000 ? "GOLD" : (earned >= 1000 ? "SILVER" : "BRONZE"));

        int currentThreshold = switch (tier) {
            case "PLATINUM" -> 7000;
            case "GOLD" -> 3000;
            case "SILVER" -> 1000;
            default -> 0;
        };
        String nextTier = switch (tier) {
            case "BRONZE" -> "SILVER";
            case "SILVER" -> "GOLD";
            case "GOLD" -> "PLATINUM";
            default -> null;
        };
        Integer nextThreshold = switch (tier) {
            case "BRONZE" -> 1000;
            case "SILVER" -> 3000;
            case "GOLD" -> 7000;
            default -> null;
        };
        int pointsToNext = nextThreshold == null ? 0 : Math.max(0, nextThreshold - earned);
        int progressPercent = nextThreshold == null ? 100
                : Math.min(100, (int) Math.round(((double) Math.max(0, earned - currentThreshold) / Math.max(1, nextThreshold - currentThreshold)) * 100));

        Map<String, Object> progress = new LinkedHashMap<>();
        progress.put("currentTier", tier);
        progress.put("nextTier", nextTier);
        progress.put("currentThreshold", currentThreshold);
        progress.put("nextThreshold", nextThreshold);
        progress.put("pointsToNext", pointsToNext);
        progress.put("progressPercent", progressPercent);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("customerId", custId);
        res.put("earnedPoints", earned);
        res.put("redeemedPoints", redeemed);
        res.put("availablePoints", available);
        res.put("currentTier", tier);
        res.put("progress", progress);
        res.put("summary", Map.of("availablePoints", available, "earnedPoints", earned, "redeemedPoints", redeemed, "currentTier", tier));
        res.put("transactions", txs);
        res.put("vouchers", vouchers);
        res.put("rewards", rewardRepo.findByActiveTrueOrderByPointsCostAsc());
        return res;
    }

    @PostMapping("/loyalty/rewards/{rewardId}/redeem")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public RedeemedRewardVoucherEntity redeemReward(
            @PathVariable String rewardId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String custId = identityService.resolveCustomerId(principal);
        LoyaltyRewardEntity reward = rewardRepo.findById(rewardId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Reward not found"));
        List<LoyaltyTransactionEntity> txs = loyaltyTxRepo.findByCustomerIdOrderByCreatedAtDesc(custId);
        int earned = txs.stream().filter(t -> "EARNED".equals(t.getType()) || "BONUS".equals(t.getType()))
                .mapToInt(LoyaltyTransactionEntity::getPoints).sum();
        int redeemed = txs.stream().filter(t -> "REDEEMED".equals(t.getType()))
                .mapToInt(t -> Math.abs(t.getPoints())).sum();
        int available = Math.max(0, earned - redeemed);
        if (available < reward.getPointsCost()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient loyalty points");
        }

        LoyaltyTransactionEntity deduct = new LoyaltyTransactionEntity();
        deduct.setId("ltx-" + UUID.randomUUID().toString().substring(0, 8));
        deduct.setCustomerId(custId);
        deduct.setType("REDEEMED");
        deduct.setPoints(-reward.getPointsCost());
        deduct.setTitle("Redeemed: " + reward.getTitle());
        deduct.setDescription("Converted " + reward.getPointsCost() + " points into reward voucher");
        deduct.setRewardId(reward.getId());
        loyaltyTxRepo.save(deduct);

        RedeemedRewardVoucherEntity voucher = new RedeemedRewardVoucherEntity();
        voucher.setId("vch-" + UUID.randomUUID().toString().substring(0, 8));
        voucher.setRewardId(reward.getId());
        voucher.setRewardTitle(reward.getTitle());
        voucher.setCustomerId(custId);
        voucher.setVoucherCode("RWD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        voucher.setPointsSpent(reward.getPointsCost());
        voucher.setDiscountType(reward.getDiscountType());
        voucher.setDiscountValue(reward.getDiscountValue());
        voucher.setMaxDiscount(reward.getMaxDiscount());
        voucher.setMinBookingAmount(reward.getMinBookingAmount());
        voucher.setStatus("AVAILABLE");
        return voucherRepo.save(voucher);
    }

    @GetMapping("/vehicles/{vehicleId}/reviews")
    public List<ReviewDto> getVehicleReviews(@PathVariable String vehicleId) {
        return reviewRepo.findByVehicleIdOrderByCreatedAtDesc(vehicleId).stream().map(mapper::toReviewDto).toList();
    }

    @GetMapping("/customers/me/reviews")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<ReviewDto> getCustomerReviews(@AuthenticationPrincipal UserPrincipal principal) {
        return reviewRepo.findByCustomerIdOrderByCreatedAtDesc(identityService.resolveCustomerId(principal))
                .stream().map(mapper::toReviewDto).toList();
    }

    @PostMapping("/reviews")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public ReviewDto submitReview(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        String bookingId = String.valueOf(body.getOrDefault("bookingId", ""));
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!b.getCustomerId().equals(custId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only review your own completed bookings");
        }
        if (!"COMPLETED".equals(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only COMPLETED bookings are eligible for review");
        }
        if (reviewRepo.existsByBookingId(bookingId)) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already reviewed this booking");
        }
        int rating = Integer.parseInt(String.valueOf(body.getOrDefault("rating", 5)));
        if (rating < 1 || rating > 5) throw new ApiException(HttpStatus.BAD_REQUEST, "Rating must be 1 to 5");

        ReviewEntity r = new ReviewEntity();
        r.setId("rev-" + UUID.randomUUID().toString().substring(0, 8));
        r.setVehicleId(b.getVehicleId());
        r.setVehicleName(b.getVehicleName());
        r.setBookingId(b.getId());
        r.setCustomerId(custId);
        r.setCustomerName(b.getCustomerName());
        r.setRating(rating);
        r.setCategoryRatingsJson(jsonHelper.toJson(body.getOrDefault("categoryRatings", Map.of())));
        r.setTitle(body.get("title") == null ? null : String.valueOf(body.get("title")));
        r.setComment(String.valueOf(body.getOrDefault("comment", "")));
        r.setVerifiedRental(true);
        ReviewEntity saved = reviewRepo.save(r);

        recalculateVehicleRating(b.getVehicleId());
        return mapper.toReviewDto(saved);
    }

    @PutMapping("/reviews/{reviewId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public ReviewDto updateReview(
            @PathVariable String reviewId,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String custId = identityService.resolveCustomerId(principal);
        ReviewEntity r = reviewRepo.findById(reviewId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Review not found"));
        if (!r.getCustomerId().equals(custId)) throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized");
        if (body.containsKey("rating")) r.setRating(Integer.parseInt(String.valueOf(body.get("rating"))));
        if (body.containsKey("title")) r.setTitle(String.valueOf(body.get("title")));
        if (body.containsKey("comment")) r.setComment(String.valueOf(body.get("comment")));
        if (body.containsKey("categoryRatings")) r.setCategoryRatingsJson(jsonHelper.toJson(body.get("categoryRatings")));
        ReviewEntity saved = reviewRepo.save(r);
        recalculateVehicleRating(r.getVehicleId());
        return mapper.toReviewDto(saved);
    }

    @DeleteMapping("/reviews/{reviewId}")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public void deleteReview(@PathVariable String reviewId, @AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        ReviewEntity r = reviewRepo.findById(reviewId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Review not found"));
        if (!r.getCustomerId().equals(custId)) throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized");
        String vehicleId = r.getVehicleId();
        reviewRepo.delete(r);
        recalculateVehicleRating(vehicleId);
    }

    @PostMapping("/reviews/{reviewId}/reply")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public ReviewDto replyToReview(@PathVariable String reviewId, @RequestBody Map<String, String> body) {
        ReviewEntity r = reviewRepo.findById(reviewId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Review not found"));
        r.setOwnerReply(body.getOrDefault("reply", "").trim());
        return mapper.toReviewDto(reviewRepo.save(r));
    }

    @GetMapping("/notifications")
    public List<NotificationDto> listNotifications(@AuthenticationPrincipal UserPrincipal principal) {
        String roleName = principal.role().name();
        String actorKey = principal.role() == Role.CUSTOMER ? identityService.resolveCustomerId(principal)
                : (principal.role() == Role.VEHICLE_OWNER ? identityService.resolveOwnerId(principal) : principal.id().toString());
        return notificationRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(n -> "ALL".equals(n.getTargetRole()) || roleName.equals(n.getTargetRole())
                        || (n.getUserId() != null && n.getUserId().equals(actorKey)))
                .map(mapper::toNotificationDto)
                .toList();
    }

    @PatchMapping("/notifications/{id}/read")
    @Transactional
    public NotificationDto markRead(@PathVariable String id) {
        NotificationEntity n = notificationRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.setRead(true);
        return mapper.toNotificationDto(notificationRepo.save(n));
    }

    @RequestMapping(value = "/notifications/read-all", method = {RequestMethod.PATCH, RequestMethod.POST})
    @Transactional
    public void markAllRead(@AuthenticationPrincipal UserPrincipal principal) {
        String roleName = principal.role().name();
        List<NotificationEntity> all = notificationRepo.findAll();
        all.stream()
                .filter(n -> !n.isRead() && ("ALL".equals(n.getTargetRole()) || roleName.equals(n.getTargetRole())))
                .forEach(n -> n.setRead(true));
        notificationRepo.saveAll(all);
    }

    @DeleteMapping("/notifications/{id}")
    @Transactional
    public void deleteNotification(@PathVariable String id) {
        notificationRepo.deleteById(id);
    }

    @GetMapping("/customers/me/notification-preferences")
    @PreAuthorize("hasRole('CUSTOMER')")
    public Map<String, Object> getNotificationPreferences(@AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        NotificationPreferenceEntity pref = prefRepo.findById(custId).orElseGet(() -> {
            NotificationPreferenceEntity p = new NotificationPreferenceEntity();
            p.setCustomerId(custId);
            p.setCategoriesJson(jsonHelper.toJson(Map.of(
                    "bookingUpdates", true, "paymentUpdates", true, "cancellationUpdates", true,
                    "reschedulingUpdates", true, "extensionUpdates", true, "vehicleReminders", true, "promotionalOffers", true
            )));
            return p;
        });
        return Map.of(
                "emailEnabled", pref.isEmailEnabled(),
                "smsEnabled", pref.isSmsEnabled(),
                "inAppEnabled", pref.isInAppEnabled(),
                "categories", jsonHelper.readValue(pref.getCategoriesJson(), new TypeReference<Map<String, Boolean>>() {}, Map.of()),
                "updatedAt", pref.getUpdatedAt() == null ? Instant.now().toString() : pref.getUpdatedAt().toString()
        );
    }

    @PutMapping("/customers/me/notification-preferences")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public Map<String, Object> saveNotificationPreferences(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String custId = identityService.resolveCustomerId(principal);
        NotificationPreferenceEntity pref = prefRepo.findById(custId).orElseGet(() -> {
            NotificationPreferenceEntity p = new NotificationPreferenceEntity();
            p.setCustomerId(custId);
            return p;
        });
        pref.setEmailEnabled(Boolean.parseBoolean(String.valueOf(body.getOrDefault("emailEnabled", true))));
        pref.setSmsEnabled(Boolean.parseBoolean(String.valueOf(body.getOrDefault("smsEnabled", true))));
        pref.setInAppEnabled(Boolean.parseBoolean(String.valueOf(body.getOrDefault("inAppEnabled", true))));
        pref.setCategoriesJson(jsonHelper.toJson(body.getOrDefault("categories", Map.of())));
        NotificationPreferenceEntity saved = prefRepo.save(pref);
        return Map.of(
                "emailEnabled", saved.isEmailEnabled(),
                "smsEnabled", saved.isSmsEnabled(),
                "inAppEnabled", saved.isInAppEnabled(),
                "categories", jsonHelper.readValue(saved.getCategoriesJson(), new TypeReference<Map<String, Boolean>>() {}, Map.of()),
                "updatedAt", saved.getUpdatedAt().toString()
        );
    }

    private void recalculateVehicleRating(String vehicleId) {
        vehicleRepo.findById(vehicleId).ifPresent(v -> {
            List<ReviewEntity> all = reviewRepo.findByVehicleIdOrderByCreatedAtDesc(vehicleId);
            if (!all.isEmpty()) {
                double avg = all.stream().mapToInt(ReviewEntity::getRating).average().orElse(4.5);
                v.setRating(BigDecimal.valueOf(avg).setScale(1, RoundingMode.HALF_UP));
                v.setReviewCount(all.size());
                vehicleRepo.save(v);
            }
        });
    }
}
