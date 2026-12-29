package com.drivesphere.analytics.controller;

import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.finance.model.PaymentEntity;
import com.drivesphere.finance.repository.PaymentRepository;
import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import com.drivesphere.maintenance.repository.MaintenanceRecordRepository;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import com.drivesphere.support.repository.SupportTicketRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@RestController
@RequestMapping("/api/analytics")
@PreAuthorize("hasAnyRole('ANALYTICS_MANAGER', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'FLEET_MANAGER')")
public class AnalyticsController {

    private final VehicleRepository vehicleRepo;
    private final BookingRepository bookingRepo;
    private final CustomerProfileRepository customerRepo;
    private final OwnerProfileRepository ownerRepo;
    private final PaymentRepository paymentRepo;
    private final MaintenanceRecordRepository maintenanceRepo;
    private final SupportTicketRepository ticketRepo;

    public AnalyticsController(
            VehicleRepository vehicleRepo,
            BookingRepository bookingRepo,
            CustomerProfileRepository customerRepo,
            OwnerProfileRepository ownerRepo,
            PaymentRepository paymentRepo,
            MaintenanceRecordRepository maintenanceRepo,
            SupportTicketRepository ticketRepo
    ) {
        this.vehicleRepo = vehicleRepo;
        this.bookingRepo = bookingRepo;
        this.customerRepo = customerRepo;
        this.ownerRepo = ownerRepo;
        this.paymentRepo = paymentRepo;
        this.maintenanceRepo = maintenanceRepo;
        this.ticketRepo = ticketRepo;
    }

    @GetMapping({"/overview", "/summary"})
    public Map<String, Object> getOverview() {
        List<BookingEntity> bookings = bookingRepo.findAll();
        List<VehicleEntity> vehicles = vehicleRepo.findAll();
        List<PaymentEntity> payments = paymentRepo.findAll();

        BigDecimal totalRevenue = payments.stream()
                .filter(p -> "RENTAL_PAYMENT".equals(p.getType()) && "SUCCESS".equals(p.getStatus()))
                .map(PaymentEntity::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long completed = bookings.stream().filter(b -> "COMPLETED".equals(b.getStatus())).count();
        long cancelled = bookings.stream().filter(b -> "CANCELLED".equals(b.getStatus())).count();
        long rentedOrReserved = vehicles.stream().filter(v -> Set.of("RENTED", "RESERVED").contains(v.getStatus())).count();
        long utilizationPct = vehicles.isEmpty() ? 0 : Math.round((rentedOrReserved * 100.0) / vehicles.size());

        BigDecimal avgBookingValue = bookings.isEmpty() ? BigDecimal.ZERO
                : bookings.stream().map(BookingEntity::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(bookings.size()), 0, RoundingMode.HALF_UP);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalRevenue", totalRevenue);
        res.put("totalVehicles", vehicles.size());
        res.put("totalBookings", bookings.size());
        res.put("completedRentals", completed);
        res.put("cancelledBookings", cancelled);
        res.put("totalCustomers", customerRepo.count());
        res.put("totalOwners", ownerRepo.count());
        res.put("fleetUtilizationPercent", utilizationPct);
        res.put("averageBookingValue", avgBookingValue);
        res.put("totalSupportTickets", ticketRepo.count());
        return res;
    }

    @GetMapping("/bookings")
    public Map<String, Object> getBookingAnalytics() {
        List<BookingEntity> bookings = bookingRepo.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        Map<String, Long> byCategory = new LinkedHashMap<>();
        for (BookingEntity b : bookings) {
            byStatus.merge(b.getStatus(), 1L, Long::sum);
            byCategory.merge(b.getVehicleCategory(), 1L, Long::sum);
        }
        return Map.of("total", bookings.size(), "byStatus", byStatus, "byCategory", byCategory);
    }

    @GetMapping({"/revenue", "/revenue-forecast"})
    public List<Map<String, Object>> getRevenueAnalytics() {
        List<PaymentEntity> payments = paymentRepo.findAll();
        Map<String, BigDecimal> byMonth = new TreeMap<>();
        for (PaymentEntity p : payments) {
            if ("RENTAL_PAYMENT".equals(p.getType()) && "SUCCESS".equals(p.getStatus())) {
                String m = p.getCreatedAt().toString().substring(0, 7);
                byMonth.merge(m, p.getAmount(), BigDecimal::add);
            }
        }
        if (byMonth.isEmpty()) {
            return List.of(Map.of("month", "Current", "actualRevenue", BigDecimal.ZERO, "simulatedForecast", BigDecimal.ZERO, "bookingsCount", 0));
        }
        return byMonth.entrySet().stream()
                .map(e -> Map.<String, Object>of(
                        "month", e.getKey(),
                        "actualRevenue", e.getValue(),
                        "simulatedForecast", e.getValue().multiply(new BigDecimal("1.08")).setScale(0, RoundingMode.HALF_UP),
                        "bookingsCount", bookingRepo.count()
                ))
                .toList();
    }

    @GetMapping("/fleet")
    public Map<String, Object> getFleetAnalytics() {
        List<VehicleEntity> vehicles = vehicleRepo.findAll();
        List<MaintenanceRecordEntity> maintenance = maintenanceRepo.findAll();
        BigDecimal maintCost = maintenance.stream()
                .map(m -> m.getActualCost() != null ? m.getActualCost() : m.getEstimatedCost())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return Map.of(
                "totalVehicles", vehicles.size(),
                "maintenanceRecords", maintenance.size(),
                "maintenanceCost", maintCost
        );
    }

    @GetMapping("/customers")
    public Map<String, Object> getCustomerAnalytics() {
        var customers = customerRepo.findAll();
        long repeat = customers.stream().filter(c -> c.getTotalBookings() >= 2).count();
        return Map.of(
                "totalCustomers", customers.size(),
                "repeatCustomers", repeat
        );
    }
}
