package com.drivesphere.operations.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "inspections")
public class InspectionEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "booking_id", nullable = false, length = 64)
    private String bookingId;

    @Column(name = "booking_ref", nullable = false, length = 40)
    private String bookingRef;

    @Column(name = "vehicle_id", nullable = false, length = 64)
    private String vehicleId;

    @Column(name = "vehicle_name", nullable = false, length = 140)
    private String vehicleName;

    @Column(nullable = false, length = 24)
    private String type;

    @Column(name = "inspector_name", nullable = false, length = 100)
    private String inspectorName;

    @Column(name = "odometer_km", nullable = false)
    private Integer odometerKm;

    @Column(name = "fuel_level_percent", nullable = false)
    private Integer fuelLevelPercent;

    @Column(name = "cleanliness_rating", nullable = false)
    private Integer cleanlinessRating = 5;

    @Column(name = "damage_notes", nullable = false, columnDefinition = "TEXT")
    private String damageNotes = "";

    @Column(name = "damage_charge_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal damageChargeAmount = BigDecimal.ZERO;

    @Column(name = "extra_km_charges", nullable = false, precision = 12, scale = 2)
    private BigDecimal extraKmCharges = BigDecimal.ZERO;

    @Column(name = "fuel_shortage_charges", nullable = false, precision = 12, scale = 2)
    private BigDecimal fuelShortageCharges = BigDecimal.ZERO;

    @Column(name = "late_fee_charges", nullable = false, precision = 12, scale = 2)
    private BigDecimal lateFeeCharges = BigDecimal.ZERO;

    @Column(name = "evidence_labels_json", nullable = false, columnDefinition = "TEXT")
    private String evidenceLabelsJson = "[]";

    @Column(name = "checklist_json", nullable = false, columnDefinition = "TEXT")
    private String checklistJson = "{}";

    @Column(name = "customer_acknowledged", nullable = false)
    private boolean customerAcknowledged = true;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt;

    @PrePersist
    void onCreate() {
        if (this.completedAt == null) this.completedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getBookingId() { return bookingId; }
    public void setBookingId(String bookingId) { this.bookingId = bookingId; }
    public String getBookingRef() { return bookingRef; }
    public void setBookingRef(String bookingRef) { this.bookingRef = bookingRef; }
    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public String getVehicleName() { return vehicleName; }
    public void setVehicleName(String vehicleName) { this.vehicleName = vehicleName; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getInspectorName() { return inspectorName; }
    public void setInspectorName(String inspectorName) { this.inspectorName = inspectorName; }
    public Integer getOdometerKm() { return odometerKm; }
    public void setOdometerKm(Integer odometerKm) { this.odometerKm = odometerKm; }
    public Integer getFuelLevelPercent() { return fuelLevelPercent; }
    public void setFuelLevelPercent(Integer fuelLevelPercent) { this.fuelLevelPercent = fuelLevelPercent; }
    public Integer getCleanlinessRating() { return cleanlinessRating; }
    public void setCleanlinessRating(Integer cleanlinessRating) { this.cleanlinessRating = cleanlinessRating; }
    public String getDamageNotes() { return damageNotes; }
    public void setDamageNotes(String damageNotes) { this.damageNotes = damageNotes; }
    public BigDecimal getDamageChargeAmount() { return damageChargeAmount; }
    public void setDamageChargeAmount(BigDecimal damageChargeAmount) { this.damageChargeAmount = damageChargeAmount; }
    public BigDecimal getExtraKmCharges() { return extraKmCharges; }
    public void setExtraKmCharges(BigDecimal extraKmCharges) { this.extraKmCharges = extraKmCharges; }
    public BigDecimal getFuelShortageCharges() { return fuelShortageCharges; }
    public void setFuelShortageCharges(BigDecimal fuelShortageCharges) { this.fuelShortageCharges = fuelShortageCharges; }
    public BigDecimal getLateFeeCharges() { return lateFeeCharges; }
    public void setLateFeeCharges(BigDecimal lateFeeCharges) { this.lateFeeCharges = lateFeeCharges; }
    public String getEvidenceLabelsJson() { return evidenceLabelsJson; }
    public void setEvidenceLabelsJson(String evidenceLabelsJson) { this.evidenceLabelsJson = evidenceLabelsJson; }
    public String getChecklistJson() { return checklistJson; }
    public void setChecklistJson(String checklistJson) { this.checklistJson = checklistJson; }
    public boolean isCustomerAcknowledged() { return customerAcknowledged; }
    public void setCustomerAcknowledged(boolean customerAcknowledged) { this.customerAcknowledged = customerAcknowledged; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
