package com.drivesphere.engagement.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "redeemed_reward_vouchers")
public class RedeemedRewardVoucherEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "reward_id", nullable = false, length = 64)
    private String rewardId;

    @Column(name = "reward_title", nullable = false, length = 120)
    private String rewardTitle;

    @Column(name = "customer_id", nullable = false, length = 64)
    private String customerId;

    @Column(name = "voucher_code", nullable = false, unique = true, length = 64)
    private String voucherCode;

    @Column(name = "points_spent", nullable = false)
    private Integer pointsSpent;

    @Column(name = "discount_type", nullable = false, length = 16)
    private String discountType;

    @Column(name = "discount_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountValue;

    @Column(name = "max_discount", nullable = false, precision = 12, scale = 2)
    private BigDecimal maxDiscount;

    @Column(name = "min_booking_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal minBookingAmount = BigDecimal.ZERO;

    @Column(nullable = false, length = 20)
    private String status = "AVAILABLE";

    @Column(name = "redeemed_at", nullable = false)
    private Instant redeemedAt;

    @Column(name = "used_booking_id", length = 64)
    private String usedBookingId;

    @Column(name = "used_booking_ref", length = 40)
    private String usedBookingRef;

    @Column(name = "used_at")
    private Instant usedAt;

    @PrePersist
    void onCreate() {
        if (this.redeemedAt == null) this.redeemedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getRewardId() { return rewardId; }
    public void setRewardId(String rewardId) { this.rewardId = rewardId; }
    public String getRewardTitle() { return rewardTitle; }
    public void setRewardTitle(String rewardTitle) { this.rewardTitle = rewardTitle; }
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getVoucherCode() { return voucherCode; }
    public void setVoucherCode(String voucherCode) { this.voucherCode = voucherCode; }
    public Integer getPointsSpent() { return pointsSpent; }
    public void setPointsSpent(Integer pointsSpent) { this.pointsSpent = pointsSpent; }
    public String getDiscountType() { return discountType; }
    public void setDiscountType(String discountType) { this.discountType = discountType; }
    public BigDecimal getDiscountValue() { return discountValue; }
    public void setDiscountValue(BigDecimal discountValue) { this.discountValue = discountValue; }
    public BigDecimal getMaxDiscount() { return maxDiscount; }
    public void setMaxDiscount(BigDecimal maxDiscount) { this.maxDiscount = maxDiscount; }
    public BigDecimal getMinBookingAmount() { return minBookingAmount; }
    public void setMinBookingAmount(BigDecimal minBookingAmount) { this.minBookingAmount = minBookingAmount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getRedeemedAt() { return redeemedAt; }
    public void setRedeemedAt(Instant redeemedAt) { this.redeemedAt = redeemedAt; }
    public String getUsedBookingId() { return usedBookingId; }
    public void setUsedBookingId(String usedBookingId) { this.usedBookingId = usedBookingId; }
    public String getUsedBookingRef() { return usedBookingRef; }
    public void setUsedBookingRef(String usedBookingRef) { this.usedBookingRef = usedBookingRef; }
    public Instant getUsedAt() { return usedAt; }
    public void setUsedAt(Instant usedAt) { this.usedAt = usedAt; }
}
