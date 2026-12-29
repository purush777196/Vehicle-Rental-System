package com.drivesphere.vehicle.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "vehicles")
public class VehicleEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "owner_id", nullable = false, length = 64)
    private String ownerId;

    @Column(name = "owner_name", nullable = false, length = 120)
    private String ownerName;

    @Column(name = "branch_id", nullable = false, length = 32)
    private String branchId;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, length = 80)
    private String brand;

    @Column(nullable = false, length = 80)
    private String model;

    @Column(nullable = false)
    private Integer year;

    @Column(nullable = false, length = 24)
    private String category;

    @Column(name = "fuel_type", nullable = false, length = 24)
    private String fuelType;

    @Column(nullable = false, length = 24)
    private String transmission;

    @Column(name = "seating_capacity", nullable = false)
    private Integer seatingCapacity;

    @Column(name = "registration_number", nullable = false, unique = true, length = 32)
    private String registrationNumber;

    @Column(name = "registration_date", length = 20)
    private String registrationDate;

    @Column(name = "registration_state", length = 60)
    private String registrationState;

    @Column(name = "registration_authority", length = 80)
    private String registrationAuthority;

    @Column(name = "registration_expiry", nullable = false, length = 20)
    private String registrationExpiry;

    @Column(name = "chassis_number", nullable = false, length = 40)
    private String chassisNumber;

    @Column(nullable = false, length = 40)
    private String color;

    @Column(name = "engine_capacity_cc")
    private Integer engineCapacityCc;

    @Column(name = "luggage_capacity_litres")
    private Integer luggageCapacityLitres;

    @Column(name = "mileage_kmpl", nullable = false, precision = 8, scale = 2)
    private BigDecimal mileageKmpl = new BigDecimal("18.00");

    @Column(name = "odometer_km", nullable = false)
    private Integer odometerKm = 0;

    @Column(name = "fuel_level_percent", nullable = false)
    private Integer fuelLevelPercent = 100;

    @Column(nullable = false, length = 80)
    private String city;

    @Column(name = "location_name", nullable = false, length = 160)
    private String locationName;

    @Column(nullable = false, length = 24)
    private String status = "PENDING_APPROVAL";

    @Column(name = "approval_status", nullable = false, length = 24)
    private String approvalStatus = "PENDING";

    @Column(name = "approval_submitted_at", length = 40)
    private String approvalSubmittedAt;

    @Column(name = "approval_reviewed_at", length = 40)
    private String approvalReviewedAt;

    @Column(name = "approval_rejection_reason", columnDefinition = "TEXT")
    private String approvalRejectionReason;

    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal rating = new BigDecimal("4.50");

    @Column(name = "review_count", nullable = false)
    private Integer reviewCount = 0;

    @Column(name = "total_trips", nullable = false)
    private Integer totalTrips = 0;

    @Column(name = "documents_json", nullable = false, columnDefinition = "TEXT")
    private String documentsJson = "[]";

    @Column(name = "images_json", nullable = false, columnDefinition = "TEXT")
    private String imagesJson = "[]";

    @Column(name = "features_json", nullable = false, columnDefinition = "TEXT")
    private String featuresJson = "[]";

    @Column(name = "hourly_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal hourlyRate;

    @Column(name = "daily_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal dailyRate;

    @Column(name = "weekly_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal weeklyRate;

    @Column(name = "monthly_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal monthlyRate;

    @Column(name = "weekend_multiplier", nullable = false, precision = 6, scale = 2)
    private BigDecimal weekendMultiplier = new BigDecimal("1.15");

    @Column(name = "seasonal_multiplier", nullable = false, precision = 6, scale = 2)
    private BigDecimal seasonalMultiplier = new BigDecimal("1.10");

    @Column(name = "security_deposit", nullable = false, precision = 12, scale = 2)
    private BigDecimal securityDeposit = new BigDecimal("5000.00");

    @Column(name = "discount_percent", nullable = false)
    private Integer discountPercent = 0;

    @Column(name = "min_rental_hours", nullable = false)
    private Integer minRentalHours = 4;

    @Column(name = "max_rental_days", nullable = false)
    private Integer maxRentalDays = 60;

    @Column(name = "extra_km_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal extraKmRate = new BigDecimal("12.00");

    @Column(name = "included_km_per_day", nullable = false)
    private Integer includedKmPerDay = 250;

    @Column(name = "insurance_provider", nullable = false, length = 120)
    private String insuranceProvider;

    @Column(name = "insurance_policy_number", nullable = false, length = 64)
    private String insurancePolicyNumber;

    @Column(name = "insurance_start_date", length = 20)
    private String insuranceStartDate;

    @Column(name = "insurance_expiry", nullable = false, length = 20)
    private String insuranceExpiry;

    @Column(name = "insurance_document_name", length = 255)
    private String insuranceDocumentName;

    @Column(name = "last_service_date", length = 20)
    private String lastServiceDate;

    @Column(name = "next_service_due_km", nullable = false)
    private Integer nextServiceDueKm = 15000;

    @Column(name = "blocked_dates_json", nullable = false, columnDefinition = "TEXT")
    private String blockedDatesJson = "[]";

    @Column(name = "is_featured", nullable = false)
    private boolean featured;

    @Column(name = "is_recommended", nullable = false)
    private boolean recommended;

    @Column(nullable = false)
    private boolean archived;

    @Column(name = "health_score", nullable = false)
    private Integer healthScore = 92;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description = "";

    @Version
    private Long version = 0L;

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
    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }
    public String getOwnerName() { return ownerName; }
    public void setOwnerName(String ownerName) { this.ownerName = ownerName; }
    public String getBranchId() { return branchId; }
    public void setBranchId(String branchId) { this.branchId = branchId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getBrand() { return brand; }
    public void setBrand(String brand) { this.brand = brand; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public Integer getYear() { return year; }
    public void setYear(Integer year) { this.year = year; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getFuelType() { return fuelType; }
    public void setFuelType(String fuelType) { this.fuelType = fuelType; }
    public String getTransmission() { return transmission; }
    public void setTransmission(String transmission) { this.transmission = transmission; }
    public Integer getSeatingCapacity() { return seatingCapacity; }
    public void setSeatingCapacity(Integer seatingCapacity) { this.seatingCapacity = seatingCapacity; }
    public String getRegistrationNumber() { return registrationNumber; }
    public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }
    public String getRegistrationDate() { return registrationDate; }
    public void setRegistrationDate(String registrationDate) { this.registrationDate = registrationDate; }
    public String getRegistrationState() { return registrationState; }
    public void setRegistrationState(String registrationState) { this.registrationState = registrationState; }
    public String getRegistrationAuthority() { return registrationAuthority; }
    public void setRegistrationAuthority(String registrationAuthority) { this.registrationAuthority = registrationAuthority; }
    public String getRegistrationExpiry() { return registrationExpiry; }
    public void setRegistrationExpiry(String registrationExpiry) { this.registrationExpiry = registrationExpiry; }
    public String getChassisNumber() { return chassisNumber; }
    public void setChassisNumber(String chassisNumber) { this.chassisNumber = chassisNumber; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public Integer getEngineCapacityCc() { return engineCapacityCc; }
    public void setEngineCapacityCc(Integer value) { engineCapacityCc = value; }
    public Integer getLuggageCapacityLitres() { return luggageCapacityLitres; }
    public void setLuggageCapacityLitres(Integer value) { luggageCapacityLitres = value; }
    public BigDecimal getMileageKmpl() { return mileageKmpl; }
    public void setMileageKmpl(BigDecimal mileageKmpl) { this.mileageKmpl = mileageKmpl; }
    public Integer getOdometerKm() { return odometerKm; }
    public void setOdometerKm(Integer odometerKm) { this.odometerKm = odometerKm; }
    public Integer getFuelLevelPercent() { return fuelLevelPercent; }
    public void setFuelLevelPercent(Integer fuelLevelPercent) { this.fuelLevelPercent = fuelLevelPercent; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getLocationName() { return locationName; }
    public void setLocationName(String locationName) { this.locationName = locationName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getApprovalSubmittedAt() { return approvalSubmittedAt; }
    public void setApprovalSubmittedAt(String approvalSubmittedAt) { this.approvalSubmittedAt = approvalSubmittedAt; }
    public String getApprovalReviewedAt() { return approvalReviewedAt; }
    public void setApprovalReviewedAt(String approvalReviewedAt) { this.approvalReviewedAt = approvalReviewedAt; }
    public String getApprovalRejectionReason() { return approvalRejectionReason; }
    public void setApprovalRejectionReason(String approvalRejectionReason) { this.approvalRejectionReason = approvalRejectionReason; }
    public BigDecimal getRating() { return rating; }
    public void setRating(BigDecimal rating) { this.rating = rating; }
    public Integer getReviewCount() { return reviewCount; }
    public void setReviewCount(Integer reviewCount) { this.reviewCount = reviewCount; }
    public Integer getTotalTrips() { return totalTrips; }
    public void setTotalTrips(Integer totalTrips) { this.totalTrips = totalTrips; }
    public String getDocumentsJson() { return documentsJson; }
    public void setDocumentsJson(String value) { documentsJson = value; }
    public String getImagesJson() { return imagesJson; }
    public void setImagesJson(String imagesJson) { this.imagesJson = imagesJson; }
    public String getFeaturesJson() { return featuresJson; }
    public void setFeaturesJson(String featuresJson) { this.featuresJson = featuresJson; }
    public BigDecimal getHourlyRate() { return hourlyRate; }
    public void setHourlyRate(BigDecimal hourlyRate) { this.hourlyRate = hourlyRate; }
    public BigDecimal getDailyRate() { return dailyRate; }
    public void setDailyRate(BigDecimal dailyRate) { this.dailyRate = dailyRate; }
    public BigDecimal getWeeklyRate() { return weeklyRate; }
    public void setWeeklyRate(BigDecimal weeklyRate) { this.weeklyRate = weeklyRate; }
    public BigDecimal getMonthlyRate() { return monthlyRate; }
    public void setMonthlyRate(BigDecimal monthlyRate) { this.monthlyRate = monthlyRate; }
    public BigDecimal getWeekendMultiplier() { return weekendMultiplier; }
    public void setWeekendMultiplier(BigDecimal weekendMultiplier) { this.weekendMultiplier = weekendMultiplier; }
    public BigDecimal getSeasonalMultiplier() { return seasonalMultiplier; }
    public void setSeasonalMultiplier(BigDecimal seasonalMultiplier) { this.seasonalMultiplier = seasonalMultiplier; }
    public BigDecimal getSecurityDeposit() { return securityDeposit; }
    public void setSecurityDeposit(BigDecimal securityDeposit) { this.securityDeposit = securityDeposit; }
    public Integer getDiscountPercent() { return discountPercent; }
    public void setDiscountPercent(Integer discountPercent) { this.discountPercent = discountPercent; }
    public Integer getMinRentalHours() { return minRentalHours; }
    public void setMinRentalHours(Integer minRentalHours) { this.minRentalHours = minRentalHours; }
    public Integer getMaxRentalDays() { return maxRentalDays; }
    public void setMaxRentalDays(Integer maxRentalDays) { this.maxRentalDays = maxRentalDays; }
    public BigDecimal getExtraKmRate() { return extraKmRate; }
    public void setExtraKmRate(BigDecimal extraKmRate) { this.extraKmRate = extraKmRate; }
    public Integer getIncludedKmPerDay() { return includedKmPerDay; }
    public void setIncludedKmPerDay(Integer includedKmPerDay) { this.includedKmPerDay = includedKmPerDay; }
    public String getInsuranceProvider() { return insuranceProvider; }
    public void setInsuranceProvider(String insuranceProvider) { this.insuranceProvider = insuranceProvider; }
    public String getInsurancePolicyNumber() { return insurancePolicyNumber; }
    public void setInsurancePolicyNumber(String insurancePolicyNumber) { this.insurancePolicyNumber = insurancePolicyNumber; }
    public String getInsuranceStartDate() { return insuranceStartDate; }
    public void setInsuranceStartDate(String insuranceStartDate) { this.insuranceStartDate = insuranceStartDate; }
    public String getInsuranceExpiry() { return insuranceExpiry; }
    public void setInsuranceExpiry(String insuranceExpiry) { this.insuranceExpiry = insuranceExpiry; }
    public String getInsuranceDocumentName() { return insuranceDocumentName; }
    public void setInsuranceDocumentName(String insuranceDocumentName) { this.insuranceDocumentName = insuranceDocumentName; }
    public String getLastServiceDate() { return lastServiceDate; }
    public void setLastServiceDate(String lastServiceDate) { this.lastServiceDate = lastServiceDate; }
    public Integer getNextServiceDueKm() { return nextServiceDueKm; }
    public void setNextServiceDueKm(Integer nextServiceDueKm) { this.nextServiceDueKm = nextServiceDueKm; }
    public String getBlockedDatesJson() { return blockedDatesJson; }
    public void setBlockedDatesJson(String blockedDatesJson) { this.blockedDatesJson = blockedDatesJson; }
    public boolean isFeatured() { return featured; }
    public void setFeatured(boolean featured) { this.featured = featured; }
    public boolean isRecommended() { return recommended; }
    public void setRecommended(boolean recommended) { this.recommended = recommended; }
    public boolean isArchived() { return archived; }
    public void setArchived(boolean archived) { this.archived = archived; }
    public Integer getHealthScore() { return healthScore; }
    public void setHealthScore(Integer healthScore) { this.healthScore = healthScore; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
