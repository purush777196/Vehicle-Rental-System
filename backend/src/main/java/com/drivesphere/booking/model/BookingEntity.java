package com.drivesphere.booking.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "bookings")
public class BookingEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "reference_code", nullable = false, unique = true, length = 40)
    private String referenceCode;

    @Column(name = "vehicle_id", nullable = false, length = 64)
    private String vehicleId;

    @Column(name = "vehicle_name", nullable = false, length = 140)
    private String vehicleName;

    @Column(name = "vehicle_category", nullable = false, length = 24)
    private String vehicleCategory;

    @Column(name = "vehicle_registration", nullable = false, length = 32)
    private String vehicleRegistration;

    @Column(name = "customer_id", nullable = false, length = 64)
    private String customerId;

    @Column(name = "customer_name", nullable = false, length = 100)
    private String customerName;

    @Column(name = "customer_phone", nullable = false, length = 24)
    private String customerPhone;

    @Column(name = "owner_id", nullable = false, length = 64)
    private String ownerId;

    @Column(name = "branch_id", nullable = false, length = 32)
    private String branchId;

    @Column(name = "pickup_location", nullable = false, length = 160)
    private String pickupLocation;

    @Column(name = "return_location", nullable = false, length = 160)
    private String returnLocation;

    @Column(name = "pickup_address", length = 255)
    private String pickupAddress;

    @Column(name = "return_address", length = 255)
    private String returnAddress;

    @Column(name = "pickup_address_label", length = 20)
    private String pickupAddressLabel;

    @Column(name = "return_address_label", length = 20)
    private String returnAddressLabel;

    @Column(name = "pickup_date", nullable = false)
    private Instant pickupDate;

    @Column(name = "return_date", nullable = false)
    private Instant returnDate;

    @Column(name = "duration_type", nullable = false, length = 20)
    private String durationType;

    @Column(name = "duration_units", nullable = false)
    private Integer durationUnits;

    @Column(nullable = false, length = 24)
    private String status;

    @Column(name = "payment_status", nullable = false, length = 24)
    private String paymentStatus;

    @Column(name = "addons_json", nullable = false, columnDefinition = "TEXT")
    private String addonsJson = "[]";

    @Column(name = "addon_quantities_json", nullable = false, columnDefinition = "TEXT")
    private String addonQuantitiesJson = "{}";

    @Column(name = "additional_driver", nullable = false)
    private boolean additionalDriver;

    @Column(name = "additional_driver_name", length = 100)
    private String additionalDriverName;

    @Column(name = "insurance_plan", nullable = false, length = 20)
    private String insurancePlan;

    @Column(name = "base_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal baseAmount;

    @Column(name = "addons_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal addonsAmount = BigDecimal.ZERO;

    @Column(name = "insurance_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal insuranceAmount = BigDecimal.ZERO;

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "tax_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "security_deposit", nullable = false, precision = 12, scale = 2)
    private BigDecimal securityDeposit = BigDecimal.ZERO;

    @Column(name = "late_fee_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal lateFeeAmount = BigDecimal.ZERO;

    @Column(name = "damage_charge_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal damageChargeAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "coupon_code", length = 40)
    private String couponCode;

    @Column(name = "reward_voucher_code", length = 64)
    private String rewardVoucherCode;

    @Column(name = "cancellation_reason", length = 255)
    private String cancellationReason;

    @Column(name = "cancellation_remarks", columnDefinition = "TEXT")
    private String cancellationRemarks;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_fee_amount", precision = 12, scale = 2)
    private BigDecimal cancellationFeeAmount;

    @Column(name = "refund_amount", precision = 12, scale = 2)
    private BigDecimal refundAmount;

    @Column(name = "extension_requested_to")
    private Instant extensionRequestedTo;

    @Column(name = "extension_status", nullable = false, length = 20)
    private String extensionStatus = "NONE";

    @Column(name = "extension_request_json", columnDefinition = "TEXT")
    private String extensionRequestJson;

    @Column(name = "extension_history_json", nullable = false, columnDefinition = "TEXT")
    private String extensionHistoryJson = "[]";

    @Column(name = "reschedule_request_json", columnDefinition = "TEXT")
    private String rescheduleRequestJson;

    @Column(name = "reschedule_history_json", nullable = false, columnDefinition = "TEXT")
    private String rescheduleHistoryJson = "[]";

    @Column(name = "otp_code", nullable = false, length = 12)
    private String otpCode;

    @Column(nullable = false)
    private boolean waitlisted;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "timeline_json", nullable = false, columnDefinition = "TEXT")
    private String timelineJson = "[]";

    @Version
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getReferenceCode() { return referenceCode; }
    public void setReferenceCode(String referenceCode) { this.referenceCode = referenceCode; }
    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public String getVehicleName() { return vehicleName; }
    public void setVehicleName(String vehicleName) { this.vehicleName = vehicleName; }
    public String getVehicleCategory() { return vehicleCategory; }
    public void setVehicleCategory(String vehicleCategory) { this.vehicleCategory = vehicleCategory; }
    public String getVehicleRegistration() { return vehicleRegistration; }
    public void setVehicleRegistration(String vehicleRegistration) { this.vehicleRegistration = vehicleRegistration; }
    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }
    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }
    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }
    public String getBranchId() { return branchId; }
    public void setBranchId(String branchId) { this.branchId = branchId; }
    public String getPickupLocation() { return pickupLocation; }
    public void setPickupLocation(String pickupLocation) { this.pickupLocation = pickupLocation; }
    public String getReturnLocation() { return returnLocation; }
    public void setReturnLocation(String returnLocation) { this.returnLocation = returnLocation; }
    public String getPickupAddress() { return pickupAddress; }
    public void setPickupAddress(String pickupAddress) { this.pickupAddress = pickupAddress; }
    public String getReturnAddress() { return returnAddress; }
    public void setReturnAddress(String returnAddress) { this.returnAddress = returnAddress; }
    public String getPickupAddressLabel() { return pickupAddressLabel; }
    public void setPickupAddressLabel(String pickupAddressLabel) { this.pickupAddressLabel = pickupAddressLabel; }
    public String getReturnAddressLabel() { return returnAddressLabel; }
    public void setReturnAddressLabel(String returnAddressLabel) { this.returnAddressLabel = returnAddressLabel; }
    public Instant getPickupDate() { return pickupDate; }
    public void setPickupDate(Instant pickupDate) { this.pickupDate = pickupDate; }
    public Instant getReturnDate() { return returnDate; }
    public void setReturnDate(Instant returnDate) { this.returnDate = returnDate; }
    public String getDurationType() { return durationType; }
    public void setDurationType(String durationType) { this.durationType = durationType; }
    public Integer getDurationUnits() { return durationUnits; }
    public void setDurationUnits(Integer durationUnits) { this.durationUnits = durationUnits; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(String paymentStatus) { this.paymentStatus = paymentStatus; }
    public String getAddonsJson() { return addonsJson; }
    public void setAddonsJson(String addonsJson) { this.addonsJson = addonsJson; }
    public String getAddonQuantitiesJson() { return addonQuantitiesJson; }
    public void setAddonQuantitiesJson(String addonQuantitiesJson) { this.addonQuantitiesJson = addonQuantitiesJson; }
    public boolean isAdditionalDriver() { return additionalDriver; }
    public void setAdditionalDriver(boolean additionalDriver) { this.additionalDriver = additionalDriver; }
    public String getAdditionalDriverName() { return additionalDriverName; }
    public void setAdditionalDriverName(String additionalDriverName) { this.additionalDriverName = additionalDriverName; }
    public String getInsurancePlan() { return insurancePlan; }
    public void setInsurancePlan(String insurancePlan) { this.insurancePlan = insurancePlan; }
    public BigDecimal getBaseAmount() { return baseAmount; }
    public void setBaseAmount(BigDecimal baseAmount) { this.baseAmount = baseAmount; }
    public BigDecimal getAddonsAmount() { return addonsAmount; }
    public void setAddonsAmount(BigDecimal addonsAmount) { this.addonsAmount = addonsAmount; }
    public BigDecimal getInsuranceAmount() { return insuranceAmount; }
    public void setInsuranceAmount(BigDecimal insuranceAmount) { this.insuranceAmount = insuranceAmount; }
    public BigDecimal getDiscountAmount() { return discountAmount; }
    public void setDiscountAmount(BigDecimal discountAmount) { this.discountAmount = discountAmount; }
    public BigDecimal getTaxAmount() { return taxAmount; }
    public void setTaxAmount(BigDecimal taxAmount) { this.taxAmount = taxAmount; }
    public BigDecimal getSecurityDeposit() { return securityDeposit; }
    public void setSecurityDeposit(BigDecimal securityDeposit) { this.securityDeposit = securityDeposit; }
    public BigDecimal getLateFeeAmount() { return lateFeeAmount; }
    public void setLateFeeAmount(BigDecimal lateFeeAmount) { this.lateFeeAmount = lateFeeAmount; }
    public BigDecimal getDamageChargeAmount() { return damageChargeAmount; }
    public void setDamageChargeAmount(BigDecimal damageChargeAmount) { this.damageChargeAmount = damageChargeAmount; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
    public String getCouponCode() { return couponCode; }
    public void setCouponCode(String couponCode) { this.couponCode = couponCode; }
    public String getRewardVoucherCode() { return rewardVoucherCode; }
    public void setRewardVoucherCode(String rewardVoucherCode) { this.rewardVoucherCode = rewardVoucherCode; }
    public String getCancellationReason() { return cancellationReason; }
    public void setCancellationReason(String cancellationReason) { this.cancellationReason = cancellationReason; }
    public String getCancellationRemarks() { return cancellationRemarks; }
    public void setCancellationRemarks(String cancellationRemarks) { this.cancellationRemarks = cancellationRemarks; }
    public Instant getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(Instant cancelledAt) { this.cancelledAt = cancelledAt; }
    public BigDecimal getCancellationFeeAmount() { return cancellationFeeAmount; }
    public void setCancellationFeeAmount(BigDecimal cancellationFeeAmount) { this.cancellationFeeAmount = cancellationFeeAmount; }
    public BigDecimal getRefundAmount() { return refundAmount; }
    public void setRefundAmount(BigDecimal refundAmount) { this.refundAmount = refundAmount; }
    public Instant getExtensionRequestedTo() { return extensionRequestedTo; }
    public void setExtensionRequestedTo(Instant extensionRequestedTo) { this.extensionRequestedTo = extensionRequestedTo; }
    public String getExtensionStatus() { return extensionStatus; }
    public void setExtensionStatus(String extensionStatus) { this.extensionStatus = extensionStatus; }
    public String getExtensionRequestJson() { return extensionRequestJson; }
    public void setExtensionRequestJson(String extensionRequestJson) { this.extensionRequestJson = extensionRequestJson; }
    public String getExtensionHistoryJson() { return extensionHistoryJson; }
    public void setExtensionHistoryJson(String extensionHistoryJson) { this.extensionHistoryJson = extensionHistoryJson; }
    public String getRescheduleRequestJson() { return rescheduleRequestJson; }
    public void setRescheduleRequestJson(String rescheduleRequestJson) { this.rescheduleRequestJson = rescheduleRequestJson; }
    public String getRescheduleHistoryJson() { return rescheduleHistoryJson; }
    public void setRescheduleHistoryJson(String rescheduleHistoryJson) { this.rescheduleHistoryJson = rescheduleHistoryJson; }
    public String getOtpCode() { return otpCode; }
    public void setOtpCode(String otpCode) { this.otpCode = otpCode; }
    public boolean isWaitlisted() { return waitlisted; }
    public void setWaitlisted(boolean waitlisted) { this.waitlisted = waitlisted; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getTimelineJson() { return timelineJson; }
    public void setTimelineJson(String timelineJson) { this.timelineJson = timelineJson; }
    public Long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
