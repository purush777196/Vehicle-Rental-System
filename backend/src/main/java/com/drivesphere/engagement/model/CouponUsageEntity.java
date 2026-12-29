package com.drivesphere.engagement.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "coupon_usages")
public class CouponUsageEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "coupon_id", nullable = false, length = 64)
    private String couponId;

    @Column(name = "coupon_code", nullable = false, length = 40)
    private String couponCode;

    @Column(name = "customer_id", nullable = false, length = 64)
    private String customerId;

    @Column(name = "booking_id", nullable = false, length = 64)
    private String bookingId;

    @Column(name = "booking_ref", nullable = false, length = 40)
    private String bookingRef;

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount;

    @Column(name = "used_at", nullable = false)
    private Instant usedAt;

    @PrePersist
    void onCreate() {
        if (this.usedAt == null) this.usedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCouponId() { return couponId; }
    public void setCouponId(String couponId) { this.couponId = couponId; }
    public String getCouponCode() { return couponCode; }
    public void setCouponCode(String couponCode) { this.couponCode = couponCode; }
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getBookingId() { return bookingId; }
    public void setBookingId(String bookingId) { this.bookingId = bookingId; }
    public String getBookingRef() { return bookingRef; }
    public void setBookingRef(String bookingRef) { this.bookingRef = bookingRef; }
    public BigDecimal getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(BigDecimal discountAmount) { this.discountAmount = discountAmount; }
    public Instant getUsedAt() { return usedAt; }
    public void setUsedAt(Instant usedAt) { this.usedAt = usedAt; }
}
