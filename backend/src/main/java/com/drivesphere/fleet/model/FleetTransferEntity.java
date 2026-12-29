package com.drivesphere.fleet.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "fleet_transfers")
public class FleetTransferEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "vehicle_id", nullable = false, length = 64)
    private String vehicleId;

    @Column(name = "vehicle_name", nullable = false, length = 140)
    private String vehicleName;

    @Column(name = "from_branch_id", nullable = false, length = 32)
    private String fromBranchId;

    @Column(name = "from_branch_name", nullable = false, length = 120)
    private String fromBranchName;

    @Column(name = "to_branch_id", nullable = false, length = 32)
    private String toBranchId;

    @Column(name = "to_branch_name", nullable = false, length = 120)
    private String toBranchName;

    @Column(name = "requested_by", nullable = false, length = 100)
    private String requestedBy;

    @Column(nullable = false, length = 24)
    private String status = "PENDING";

    @Column(name = "requested_at", nullable = false)
    private Instant requestedAt;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @PrePersist
    void onCreate() {
        if (this.requestedAt == null) this.requestedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public String getVehicleName() { return vehicleName; }
    public void setVehicleName(String vehicleName) { this.vehicleName = vehicleName; }
    public String getFromBranchId() { return fromBranchId; }
    public void setFromBranchId(String fromBranchId) { this.fromBranchId = fromBranchId; }
    public String getFromBranchName() { return fromBranchName; }
    public void setFromBranchName(String fromBranchName) { this.fromBranchName = fromBranchName; }
    public String getToBranchId() { return toBranchId; }
    public void setToBranchId(String toBranchId) { this.toBranchId = toBranchId; }
    public String getToBranchName() { return toBranchName; }
    public void setToBranchName(String toBranchName) { this.toBranchName = toBranchName; }
    public String getRequestedBy() { return requestedBy; }
    public void setRequestedBy(String requestedBy) { this.requestedBy = requestedBy; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getRequestedAt() { return requestedAt; }
    public void setRequestedAt(Instant requestedAt) { this.requestedAt = requestedAt; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
