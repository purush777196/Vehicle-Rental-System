package com.drivesphere.maintenance.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "maintenance_records")
public class MaintenanceRecordEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "vehicle_id", nullable = false, length = 64)
    private String vehicleId;

    @Column(name = "vehicle_name", nullable = false, length = 140)
    private String vehicleName;

    @Column(name = "vehicle_registration", nullable = false, length = 32)
    private String vehicleRegistration;

    @Column(nullable = false, length = 120)
    private String type;

    @Column(nullable = false, length = 20)
    private String priority;

    @Column(nullable = false, length = 24)
    private String status;

    @Column(name = "service_center", nullable = false, length = 140)
    private String serviceCenter;

    @Column(name = "technician_name", nullable = false, length = 100)
    private String technicianName;

    @Column(name = "scheduled_date", nullable = false, length = 24)
    private String scheduledDate;

    @Column(name = "completed_date", length = 24)
    private String completedDate;

    @Column(name = "estimated_cost", nullable = false, precision = 12, scale = 2)
    private BigDecimal estimatedCost = BigDecimal.ZERO;

    @Column(name = "actual_cost", precision = 12, scale = 2)
    private BigDecimal actualCost;

    @Column(name = "odometer_at_service", nullable = false)
    private Integer odometerAtService = 0;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "parts_used_json", nullable = false, columnDefinition = "TEXT")
    private String partsUsedJson = "[]";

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
    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public String getVehicleName() { return vehicleName; }
    public void setVehicleName(String vehicleName) { this.vehicleName = vehicleName; }
    public String getVehicleRegistration() { return vehicleRegistration; }
    public void setVehicleRegistration(String vehicleRegistration) { this.vehicleRegistration = vehicleRegistration; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getServiceCenter() { return serviceCenter; }
    public void setServiceCenter(String serviceCenter) { this.serviceCenter = serviceCenter; }
    public String getTechnicianName() { return technicianName; }
    public void setTechnicianName(String technicianName) { this.technicianName = technicianName; }
    public String getScheduledDate() { return scheduledDate; }
    public void setScheduledDate(String scheduledDate) { this.scheduledDate = scheduledDate; }
    public String getCompletedDate() { return completedDate; }
    public void setCompletedDate(String completedDate) { this.completedDate = completedDate; }
    public BigDecimal getEstimatedCost() { return estimatedCost; }
    public void setEstimatedCost(BigDecimal estimatedCost) { this.estimatedCost = estimatedCost; }
    public BigDecimal getActualCost() { return actualCost; }
    public void setActualCost(BigDecimal actualCost) { this.actualCost = actualCost; }
    public Integer getOdometerAtService() { return odometerAtService; }
    public void setOdometerAtService(Integer odometerAtService) { this.odometerAtService = odometerAtService; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPartsUsedJson() { return partsUsedJson; }
    public void setPartsUsedJson(String partsUsedJson) { this.partsUsedJson = partsUsedJson; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
