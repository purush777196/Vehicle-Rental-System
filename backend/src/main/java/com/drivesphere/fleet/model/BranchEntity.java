package com.drivesphere.fleet.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "branches")
public class BranchEntity {

    @Id
    @Column(length = 32)
    private String id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 80)
    private String city;

    @Column(nullable = false, length = 80)
    private String state;

    @Column(nullable = false, length = 255)
    private String address;

    @Column(nullable = false, length = 32)
    private String phone;

    @Column(name = "opening_hours", nullable = false, length = 80)
    private String openingHours;

    @Column(name = "manager_name", nullable = false, length = 100)
    private String managerName;

    @Column(nullable = false)
    private Integer capacity = 20;

    @Column(name = "active_vehicles", nullable = false)
    private Integer activeVehicles = 0;

    @Column(nullable = false, precision = 9, scale = 6)
    private BigDecimal lat = BigDecimal.ZERO;

    @Column(nullable = false, precision = 9, scale = 6)
    private BigDecimal lng = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean active = true;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getState() { return state; }
    public void setState(String state) { this.state = state; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getOpeningHours() { return openingHours; }
    public void setOpeningHours(String openingHours) { this.openingHours = openingHours; }
    public String getManagerName() { return managerName; }
    public void setManagerName(String managerName) { this.managerName = managerName; }
    public Integer getCapacity() { return capacity; }
    public void setCapacity(Integer capacity) { this.capacity = capacity; }
    public Integer getActiveVehicles() { return activeVehicles; }
    public void setActiveVehicles(Integer activeVehicles) { this.activeVehicles = activeVehicles; }
    public BigDecimal getLat() { return lat; }
    public void setLat(BigDecimal lat) { this.lat = lat; }
    public BigDecimal getLng() { return lng; }
    public void setLng(BigDecimal lng) { this.lng = lng; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
