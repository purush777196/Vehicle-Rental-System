package com.drivesphere.engagement.model;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "favorites")
@IdClass(FavoriteEntity.FavoriteId.class)
public class FavoriteEntity {

    @Id
    @Column(name = "customer_id", length = 64)
    private String customerId;

    @Id
    @Column(name = "vehicle_id", length = 64)
    private String vehicleId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
    }

    public static class FavoriteId implements Serializable {
        private String customerId;
        private String vehicleId;

        public FavoriteId() {}
        public FavoriteId(String customerId, String vehicleId) {
            this.customerId = customerId;
            this.vehicleId = vehicleId;
        }
        @Override public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof FavoriteId that)) return false;
            return Objects.equals(customerId, that.customerId) && Objects.equals(vehicleId, that.vehicleId);
        }
        @Override public int hashCode() { return Objects.hash(customerId, vehicleId); }
    }

    public String getCustomerId() { return customerId; }
    public void setCustomerId(String customerId) { this.customerId = customerId; }
    public String getVehicleId() { return vehicleId; }
    public void setVehicleId(String vehicleId) { this.vehicleId = vehicleId; }
    public Instant getCreatedAt() { return createdAt; }
}
