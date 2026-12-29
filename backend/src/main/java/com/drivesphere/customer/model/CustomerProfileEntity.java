package com.drivesphere.customer.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "customer_profiles")
public class CustomerProfileEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "user_id", unique = true)
    private UUID userId;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, unique = true, length = 160)
    private String email;

    @Column(nullable = false, length = 24)
    private String phone;

    @Column(name = "date_of_birth", length = 20)
    private String dateOfBirth;

    @Column(length = 80)
    private String city;

    @Column(length = 80)
    private String state;

    @Column(name = "pin_code", length = 12)
    private String pinCode;

    @Column(length = 255)
    private String address;

    @Column(name = "driving_licence_number", length = 40)
    private String drivingLicenceNumber;

    @Column(name = "driving_licence_issue_date", length = 20)
    private String drivingLicenceIssueDate;

    @Column(name = "driving_licence_expiry", length = 20)
    private String drivingLicenceExpiry;

    @Column(name = "driving_licence_category", length = 24)
    private String drivingLicenceCategory;

    @Column(name = "licence_preview_label", length = 255)
    private String licencePreviewLabel;

    @Column(name = "licence_back_label", length = 255)
    private String licenceBackLabel;

    @Column(name = "verification_status", nullable = false, length = 24)
    private String verificationStatus = "NOT_SUBMITTED";

    @Column(name = "verification_submitted_at", length = 40)
    private String verificationSubmittedAt;

    @Column(name = "verification_reviewed_at", length = 40)
    private String verificationReviewedAt;

    @Column(name = "verification_rejection_reason", columnDefinition = "TEXT")
    private String verificationRejectionReason;

    @Column(name = "emergency_contact_name", length = 100)
    private String emergencyContactName;

    @Column(name = "emergency_contact_phone", length = 24)
    private String emergencyContactPhone;

    @Column(name = "joined_date", length = 20)
    private String joinedDate;

    @Column(name = "total_bookings", nullable = false)
    private Integer totalBookings = 0;

    @Column(name = "total_spend", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalSpend = BigDecimal.ZERO;

    @Column(name = "loyalty_tier", nullable = false, length = 20)
    private String loyaltyTier = "BRONZE";

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(name = "saved_payment_masks_json", nullable = false, columnDefinition = "TEXT")
    private String savedPaymentMasksJson = "[]";

    @Column(name = "notification_preferences_json", nullable = false, columnDefinition = "TEXT")
    private String notificationPreferencesJson = "{}";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(String dateOfBirth) { this.dateOfBirth = dateOfBirth; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getState() { return state; }
    public void setState(String state) { this.state = state; }
    public String getPinCode() { return pinCode; }
    public void setPinCode(String pinCode) { this.pinCode = pinCode; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getDrivingLicenceNumber() { return drivingLicenceNumber; }
    public void setDrivingLicenceNumber(String drivingLicenceNumber) { this.drivingLicenceNumber = drivingLicenceNumber; }
    public String getDrivingLicenceIssueDate() { return drivingLicenceIssueDate; }
    public void setDrivingLicenceIssueDate(String drivingLicenceIssueDate) { this.drivingLicenceIssueDate = drivingLicenceIssueDate; }
    public String getDrivingLicenceExpiry() { return drivingLicenceExpiry; }
    public void setDrivingLicenceExpiry(String drivingLicenceExpiry) { this.drivingLicenceExpiry = drivingLicenceExpiry; }
    public String getDrivingLicenceCategory() { return drivingLicenceCategory; }
    public void setDrivingLicenceCategory(String drivingLicenceCategory) { this.drivingLicenceCategory = drivingLicenceCategory; }
    public String getLicencePreviewLabel() { return licencePreviewLabel; }
    public void setLicencePreviewLabel(String licencePreviewLabel) { this.licencePreviewLabel = licencePreviewLabel; }
    public String getLicenceBackLabel() { return licenceBackLabel; }
    public void setLicenceBackLabel(String licenceBackLabel) { this.licenceBackLabel = licenceBackLabel; }
    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    public String getVerificationSubmittedAt() { return verificationSubmittedAt; }
    public void setVerificationSubmittedAt(String verificationSubmittedAt) { this.verificationSubmittedAt = verificationSubmittedAt; }
    public String getVerificationReviewedAt() { return verificationReviewedAt; }
    public void setVerificationReviewedAt(String verificationReviewedAt) { this.verificationReviewedAt = verificationReviewedAt; }
    public String getVerificationRejectionReason() { return verificationRejectionReason; }
    public void setVerificationRejectionReason(String verificationRejectionReason) { this.verificationRejectionReason = verificationRejectionReason; }
    public String getEmergencyContactName() { return emergencyContactName; }
    public void setEmergencyContactName(String emergencyContactName) { this.emergencyContactName = emergencyContactName; }
    public String getEmergencyContactPhone() { return emergencyContactPhone; }
    public void setEmergencyContactPhone(String emergencyContactPhone) { this.emergencyContactPhone = emergencyContactPhone; }
    public String getJoinedDate() { return joinedDate; }
    public void setJoinedDate(String joinedDate) { this.joinedDate = joinedDate; }
    public Integer getTotalBookings() { return totalBookings; }
    public void setTotalBookings(Integer totalBookings) { this.totalBookings = totalBookings; }
    public BigDecimal getTotalSpend() { return totalSpend; }
    public void setTotalSpend(BigDecimal totalSpend) { this.totalSpend = totalSpend; }
    public String getLoyaltyTier() { return loyaltyTier; }
    public void setLoyaltyTier(String loyaltyTier) { this.loyaltyTier = loyaltyTier; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSavedPaymentMasksJson() { return savedPaymentMasksJson; }
    public void setSavedPaymentMasksJson(String savedPaymentMasksJson) { this.savedPaymentMasksJson = savedPaymentMasksJson; }
    public String getNotificationPreferencesJson() { return notificationPreferencesJson; }
    public void setNotificationPreferencesJson(String notificationPreferencesJson) { this.notificationPreferencesJson = notificationPreferencesJson; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
