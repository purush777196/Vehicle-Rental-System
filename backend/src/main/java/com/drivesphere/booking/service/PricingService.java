package com.drivesphere.booking.service;

import com.drivesphere.admin.model.SystemSettingEntity;
import com.drivesphere.admin.repository.SystemSettingRepository;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.engagement.model.CouponEntity;
import com.drivesphere.engagement.repository.CouponRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@Service
public class PricingService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private static final Map<String, BigDecimal> ADDON_DAILY_PRICES = Map.of(
            "gps", new BigDecimal("150"),
            "child-seat", new BigDecimal("200"),
            "extra-helmet", new BigDecimal("100"),
            "roof-rack", new BigDecimal("250"),
            "fastag-unlimited", new BigDecimal("300"),
            "roadside-plus", new BigDecimal("180"),
            "dashcam", new BigDecimal("220")
    );

    private static final Map<String, BigDecimal> INSURANCE_DAILY_PRICES = Map.of(
            "BASIC", BigDecimal.ZERO,
            "STANDARD", new BigDecimal("350"),
            "ZERO_DEP", new BigDecimal("750")
    );

    private final VehicleRepository vehicleRepository;
    private final CouponRepository couponRepository;
    private final SystemSettingRepository settingRepository;

    public PricingService(
            VehicleRepository vehicleRepository,
            CouponRepository couponRepository,
            SystemSettingRepository settingRepository
    ) {
        this.vehicleRepository = vehicleRepository;
        this.couponRepository = couponRepository;
        this.settingRepository = settingRepository;
    }

    public record PriceCalculationRequest(
            String vehicleId,
            String pickupDate,
            String returnDate,
            String durationType,
            List<String> selectedAddonIds,
            Map<String, Integer> addonQuantities,
            Boolean additionalDriver,
            String insurancePlan,
            BigDecimal couponDiscountPercent,
            BigDecimal couponFlatDiscount,
            String couponCode
    ) {}

    public record PriceCalculationResponse(
            boolean validDates,
            long totalHours,
            String durationLabel,
            int durationUnits,
            int billableDays,
            BigDecimal baseAmount,
            BigDecimal weekendSurcharge,
            BigDecimal addonsAmount,
            BigDecimal additionalDriverAmount,
            BigDecimal insuranceAmount,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxableAmount,
            BigDecimal taxRatePercent,
            BigDecimal taxAmount,
            BigDecimal securityDeposit,
            BigDecimal totalPayable
    ) {}

    public PriceCalculationResponse calculate(PriceCalculationRequest req) {
        VehicleEntity vehicle = vehicleRepository.findById(req.vehicleId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));

        Instant start = parseInstant(req.pickupDate());
        Instant end = parseInstant(req.returnDate());
        if (start == null || end == null || !end.isAfter(start)) {
            return new PriceCalculationResponse(
                    false, 0, "Invalid dates", 0, 0,
                    BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                    BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                    getTaxRatePercent(), BigDecimal.ZERO, vehicle.getSecurityDeposit(), BigDecimal.ZERO
            );
        }

        long totalHours = Math.max(1, (long) Math.ceil(Duration.between(start, end).toMinutes() / 60.0));
        int billableDays = Math.max(1, (int) Math.ceil(totalHours / 24.0));
        String durType = req.durationType() != null ? req.durationType().toUpperCase() : "DAILY";

        int durationUnits;
        String durationLabel;
        BigDecimal baseAmount;
        switch (durType) {
            case "HOURLY" -> {
                durationUnits = (int) totalHours;
                durationLabel = durationUnits + (durationUnits == 1 ? " hour" : " hours");
                baseAmount = vehicle.getHourlyRate().multiply(BigDecimal.valueOf(durationUnits));
            }
            case "WEEKLY" -> {
                durationUnits = Math.max(1, (int) Math.ceil(billableDays / 7.0));
                durationLabel = durationUnits + (durationUnits == 1 ? " week" : " weeks");
                baseAmount = vehicle.getWeeklyRate().multiply(BigDecimal.valueOf(durationUnits));
            }
            case "MONTHLY" -> {
                durationUnits = Math.max(1, (int) Math.ceil(billableDays / 30.0));
                durationLabel = durationUnits + (durationUnits == 1 ? " month" : " months");
                baseAmount = vehicle.getMonthlyRate().multiply(BigDecimal.valueOf(durationUnits));
            }
            default -> {
                durationUnits = billableDays;
                durationLabel = durationUnits + (durationUnits == 1 ? " day" : " days");
                baseAmount = vehicle.getDailyRate().multiply(BigDecimal.valueOf(durationUnits));
            }
        }

        boolean touchesWeekend = touchesWeekend(start, end);
        BigDecimal weekendSurcharge = BigDecimal.ZERO;
        if (touchesWeekend && vehicle.getWeekendMultiplier().compareTo(BigDecimal.ONE) > 0) {
            BigDecimal extraRatio = vehicle.getWeekendMultiplier().subtract(BigDecimal.ONE);
            weekendSurcharge = baseAmount.multiply(extraRatio).setScale(0, RoundingMode.HALF_UP);
        }

        BigDecimal addonsAmount = BigDecimal.ZERO;
        if (req.selectedAddonIds() != null) {
            for (String addonId : req.selectedAddonIds()) {
                BigDecimal perDay = ADDON_DAILY_PRICES.getOrDefault(addonId, new BigDecimal("150"));
                int qty = 1;
                if (req.addonQuantities() != null && req.addonQuantities().containsKey(addonId)) {
                    qty = Math.max(1, Math.min(4, req.addonQuantities().get(addonId)));
                }
                addonsAmount = addonsAmount.add(perDay.multiply(BigDecimal.valueOf(billableDays)).multiply(BigDecimal.valueOf(qty)));
            }
        }

        BigDecimal additionalDriverAmount = Boolean.TRUE.equals(req.additionalDriver())
                ? new BigDecimal("299").multiply(BigDecimal.valueOf(billableDays))
                : BigDecimal.ZERO;

        String plan = req.insurancePlan() != null ? req.insurancePlan().toUpperCase() : "BASIC";
        BigDecimal insuranceDaily = INSURANCE_DAILY_PRICES.getOrDefault(plan, BigDecimal.ZERO);
        BigDecimal insuranceAmount = insuranceDaily.multiply(BigDecimal.valueOf(billableDays));

        BigDecimal subtotal = baseAmount.add(weekendSurcharge).add(addonsAmount).add(additionalDriverAmount).add(insuranceAmount)
                .setScale(0, RoundingMode.HALF_UP);

        BigDecimal vehicleDiscount = BigDecimal.ZERO;
        if (vehicle.getDiscountPercent() != null && vehicle.getDiscountPercent() > 0) {
            vehicleDiscount = baseAmount.multiply(BigDecimal.valueOf(vehicle.getDiscountPercent()))
                    .divide(HUNDRED, 0, RoundingMode.HALF_UP);
        }

        BigDecimal couponDiscount = resolveCouponDiscount(req, subtotal);
        BigDecimal discountAmount = vehicleDiscount.add(couponDiscount).min(subtotal).setScale(0, RoundingMode.HALF_UP);

        BigDecimal taxableAmount = subtotal.subtract(discountAmount).max(BigDecimal.ZERO);
        BigDecimal taxRatePercent = getTaxRatePercent();
        BigDecimal taxAmount = taxableAmount.multiply(taxRatePercent).divide(HUNDRED, 0, RoundingMode.HALF_UP);
        BigDecimal totalPayable = taxableAmount.add(taxAmount).setScale(0, RoundingMode.HALF_UP);

        return new PriceCalculationResponse(
                true,
                totalHours,
                durationLabel,
                durationUnits,
                billableDays,
                baseAmount.setScale(0, RoundingMode.HALF_UP),
                weekendSurcharge,
                addonsAmount.add(additionalDriverAmount).setScale(0, RoundingMode.HALF_UP),
                additionalDriverAmount,
                insuranceAmount.setScale(0, RoundingMode.HALF_UP),
                subtotal,
                discountAmount,
                taxableAmount,
                taxRatePercent,
                taxAmount,
                vehicle.getSecurityDeposit().setScale(0, RoundingMode.HALF_UP),
                totalPayable
        );
    }

    private BigDecimal resolveCouponDiscount(PriceCalculationRequest req, BigDecimal subtotal) {
        if (req.couponCode() != null && !req.couponCode().isBlank()) {
            CouponEntity coupon = couponRepository.findByCodeIgnoreCase(req.couponCode().trim()).orElse(null);
            if (coupon != null && coupon.isActive()
                    && coupon.getUsageCount() < coupon.getUsageLimit()
                    && subtotal.compareTo(coupon.getMinOrderAmount()) >= 0) {
                BigDecimal raw = "PERCENT".equalsIgnoreCase(coupon.getDiscountType())
                        ? subtotal.multiply(coupon.getDiscountValue()).divide(HUNDRED, 0, RoundingMode.HALF_UP)
                        : coupon.getDiscountValue();
                return raw.min(coupon.getMaxDiscount()).max(BigDecimal.ZERO);
            }
        }
        BigDecimal computed = BigDecimal.ZERO;
        if (req.couponDiscountPercent() != null && req.couponDiscountPercent().compareTo(BigDecimal.ZERO) > 0) {
            computed = computed.add(subtotal.multiply(req.couponDiscountPercent()).divide(HUNDRED, 0, RoundingMode.HALF_UP));
        }
        if (req.couponFlatDiscount() != null && req.couponFlatDiscount().compareTo(BigDecimal.ZERO) > 0) {
            computed = computed.add(req.couponFlatDiscount());
        }
        return computed.min(subtotal);
    }

    public BigDecimal getTaxRatePercent() {
        return settingRepository.findById("TAX_RATE_PERCENT")
                .map(SystemSettingEntity::getSettingValue)
                .map(BigDecimal::new)
                .orElse(new BigDecimal("18"));
    }

    public BigDecimal getPlatformCommissionPercent() {
        return settingRepository.findById("PLATFORM_COMMISSION_PERCENT")
                .map(SystemSettingEntity::getSettingValue)
                .map(BigDecimal::new)
                .orElse(new BigDecimal("15"));
    }

    private Instant parseInstant(String iso) {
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

    private boolean touchesWeekend(Instant start, Instant end) {
        LocalDate d1 = start.atZone(IST).toLocalDate();
        LocalDate d2 = end.atZone(IST).toLocalDate();
        for (LocalDate d = d1; !d.isAfter(d2); d = d.plusDays(1)) {
            DayOfWeek dow = d.getDayOfWeek();
            if (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY) return true;
        }
        return false;
    }
}
