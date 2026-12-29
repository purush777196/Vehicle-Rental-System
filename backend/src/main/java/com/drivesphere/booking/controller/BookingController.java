package com.drivesphere.booking.controller;

import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.service.BookingWorkflowService;
import com.drivesphere.common.dto.DomainDtos.BookingDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BookingController {

    private final BookingWorkflowService bookingService;

    public BookingController(BookingWorkflowService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/bookings")
    public List<BookingDto> listBookings(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.listAuthorizedBookings(principal);
    }

    @GetMapping("/customers/me/bookings")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<BookingDto> listMyCustomerBookings(@AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.listMyCustomerBookings(principal);
    }

    @GetMapping("/bookings/{id}")
    public BookingDto getBooking(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.getBookingAuthorized(id, principal);
    }

    @PostMapping("/bookings")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public ResponseEntity<BookingDto> createBooking(
            @RequestBody Map<String, Object> request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.createBooking(request, principal));
    }

    @PostMapping("/bookings/{id}/approve")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public BookingDto approveBooking(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String note = body != null ? body.getOrDefault("note", "Booking approved") : "Booking approved";
        return bookingService.transitionStatus(id, "CONFIRMED", note, principal);
    }

    @PostMapping("/bookings/{id}/reject")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public BookingDto rejectBooking(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String note = body != null ? body.getOrDefault("note", "Booking rejected") : "Booking rejected";
        return bookingService.transitionStatus(id, "REJECTED", note, principal);
    }

    @PatchMapping("/bookings/{id}/status")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'BOOKING_MANAGER', 'OPERATIONS_STAFF', 'FINANCE_MANAGER', 'SUPER_ADMIN')")
    public BookingDto transitionStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String nextStatus = body.getOrDefault("nextStatus", body.getOrDefault("status", ""));
        String note = body.getOrDefault("note", "");
        return bookingService.transitionStatus(id, nextStatus, note, principal);
    }

    @PostMapping("/bookings/{id}/cancel")
    public BookingDto cancelBooking(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.cancelBooking(
                id,
                body.getOrDefault("reason", ""),
                body.get("remarks"),
                principal
        );
    }

    @PostMapping("/bookings/{id}/reschedule")
    @PreAuthorize("hasRole('CUSTOMER')")
    public BookingDto requestReschedule(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.requestReschedule(
                id,
                body.get("newPickupDate"),
                body.get("newReturnDate"),
                body.get("reason"),
                principal
        );
    }

    @PatchMapping("/bookings/{id}/reschedule")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public BookingDto resolveReschedule(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        boolean approved = Boolean.parseBoolean(String.valueOf(body.getOrDefault("approved", false)));
        String note = body.get("note") == null ? null : String.valueOf(body.get("note"));
        return bookingService.resolveReschedule(id, approved, note, principal);
    }

    @PostMapping("/bookings/{id}/extend")
    @PreAuthorize("hasRole('CUSTOMER')")
    public BookingDto requestExtension(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return bookingService.requestExtension(id, body.get("newReturnDate"), body.get("reason"), principal);
    }

    @PatchMapping("/bookings/{id}/extend")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'BOOKING_MANAGER', 'SUPER_ADMIN')")
    public BookingDto resolveExtension(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        boolean approved = Boolean.parseBoolean(String.valueOf(body.getOrDefault("approved", false)));
        String note = body.get("note") == null ? null : String.valueOf(body.get("note"));
        return bookingService.resolveExtension(id, approved, note, principal);
    }

    @GetMapping("/bookings/{id}/timeline")
    public Map<String, Object> getTimeline(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        return bookingService.getTimeline(id, principal);
    }
}
