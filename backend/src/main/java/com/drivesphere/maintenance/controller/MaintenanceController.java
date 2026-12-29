package com.drivesphere.maintenance.controller;

import com.drivesphere.common.dto.DomainDtos.MaintenanceRecordDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import com.drivesphere.maintenance.model.SparePartEntity;
import com.drivesphere.maintenance.repository.MaintenanceRecordRepository;
import com.drivesphere.maintenance.repository.SparePartRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class MaintenanceController {

    private final MaintenanceRecordRepository maintRepo;
    private final SparePartRepository partRepo;
    private final VehicleRepository vehicleRepo;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public MaintenanceController(
            MaintenanceRecordRepository maintRepo,
            SparePartRepository partRepo,
            VehicleRepository vehicleRepo,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.maintRepo = maintRepo;
        this.partRepo = partRepo;
        this.vehicleRepo = vehicleRepo;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @GetMapping("/maintenance")
    @PreAuthorize("hasAnyRole('MAINTENANCE_MANAGER', 'FLEET_MANAGER', 'OPERATIONS_STAFF', 'VEHICLE_OWNER', 'ANALYTICS_MANAGER', 'SUPER_ADMIN')")
    public List<MaintenanceRecordDto> listRecords() {
        return maintRepo.findAllByOrderByCreatedAtDesc().stream().map(mapper::toMaintenanceDto).toList();
    }

    @GetMapping("/vehicles/{id}/maintenance-history")
    @PreAuthorize("hasAnyRole('MAINTENANCE_MANAGER', 'FLEET_MANAGER', 'OPERATIONS_STAFF', 'VEHICLE_OWNER', 'SUPER_ADMIN')")
    public List<MaintenanceRecordDto> listByVehicle(@PathVariable String id) {
        return maintRepo.findByVehicleIdOrderByCreatedAtDesc(id).stream().map(mapper::toMaintenanceDto).toList();
    }

    @PostMapping("/maintenance")
    @PreAuthorize("hasAnyRole('MAINTENANCE_MANAGER', 'FLEET_MANAGER', 'OPERATIONS_STAFF', 'VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public MaintenanceRecordDto createRecord(@RequestBody Map<String, Object> body) {
        String vehicleId = String.valueOf(body.getOrDefault("vehicleId", ""));
        VehicleEntity v = vehicleRepo.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));

        MaintenanceRecordEntity m = new MaintenanceRecordEntity();
        m.setId("mnt-" + UUID.randomUUID().toString().substring(0, 8));
        m.setVehicleId(v.getId());
        m.setVehicleName(v.getName());
        m.setVehicleRegistration(v.getRegistrationNumber());
        m.setType(String.valueOf(body.getOrDefault("type", "Periodic Service")));
        m.setPriority(String.valueOf(body.getOrDefault("priority", "MEDIUM")).toUpperCase());
        m.setStatus(String.valueOf(body.getOrDefault("status", "SCHEDULED")).toUpperCase());
        m.setServiceCenter(String.valueOf(body.getOrDefault("serviceCenter", "DriveSphere Authorized Bay")));
        m.setTechnicianName(String.valueOf(body.getOrDefault("technicianName", "Suresh Iyer")));
        m.setScheduledDate(String.valueOf(body.getOrDefault("scheduledDate", LocalDate.now().toString())));
        m.setEstimatedCost(new BigDecimal(String.valueOf(body.getOrDefault("estimatedCost", "3500"))));
        m.setOdometerAtService(Integer.parseInt(String.valueOf(body.getOrDefault("odometerAtService", v.getOdometerKm()))));
        m.setDescription(String.valueOf(body.getOrDefault("description", "Scheduled vehicle service")));
        m.setPartsUsedJson(jsonHelper.toJson(body.getOrDefault("partsUsed", List.of())));

        if (Set.of("IN_PROGRESS", "OVERDUE", "EMERGENCY").contains(m.getStatus())) {
            if (!"INACTIVE".equals(v.getStatus())) v.setStatus("MAINTENANCE");
            vehicleRepo.save(v);
        }
        return mapper.toMaintenanceDto(maintRepo.save(m));
    }

    @RequestMapping(value = "/maintenance/{id}", method = {RequestMethod.PATCH, RequestMethod.PUT})
    @PreAuthorize("hasAnyRole('MAINTENANCE_MANAGER', 'FLEET_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public MaintenanceRecordDto updateRecord(@PathVariable String id, @RequestBody Map<String, Object> patch) {
        MaintenanceRecordEntity m = maintRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Maintenance record not found"));

        if (patch.containsKey("status")) m.setStatus(String.valueOf(patch.get("status")).toUpperCase());
        if (patch.containsKey("priority")) m.setPriority(String.valueOf(patch.get("priority")).toUpperCase());
        if (patch.containsKey("technicianName")) m.setTechnicianName(String.valueOf(patch.get("technicianName")));
        if (patch.containsKey("actualCost") && patch.get("actualCost") != null) {
            m.setActualCost(new BigDecimal(String.valueOf(patch.get("actualCost"))));
        }
        if (patch.containsKey("completedDate")) m.setCompletedDate(String.valueOf(patch.get("completedDate")));

        if ("COMPLETED".equals(m.getStatus())) {
            if (m.getCompletedDate() == null || m.getCompletedDate().isBlank()) {
                m.setCompletedDate(LocalDate.now().toString());
            }
            vehicleRepo.findById(m.getVehicleId()).ifPresent(v -> {
                if ("MAINTENANCE".equals(v.getStatus())) v.setStatus("AVAILABLE");
                v.setLastServiceDate(m.getCompletedDate());
                v.setHealthScore(Math.min(100, Math.max(v.getHealthScore(), 94)));
                vehicleRepo.save(v);
            });
        } else if (Set.of("IN_PROGRESS", "OVERDUE", "EMERGENCY").contains(m.getStatus())) {
            vehicleRepo.findById(m.getVehicleId()).ifPresent(v -> {
                if (!"INACTIVE".equals(v.getStatus())) v.setStatus("MAINTENANCE");
                vehicleRepo.save(v);
            });
        }

        return mapper.toMaintenanceDto(maintRepo.save(m));
    }

    @GetMapping("/maintenance/parts")
    @PreAuthorize("hasAnyRole('MAINTENANCE_MANAGER', 'FLEET_MANAGER', 'SUPER_ADMIN')")
    public List<SparePartEntity> listSpareParts() {
        return partRepo.findAll();
    }
}
