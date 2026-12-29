package com.drivesphere.booking.repository;

import com.drivesphere.booking.model.BookingEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<BookingEntity, String> {
    List<BookingEntity> findByCustomerIdOrderByCreatedAtDesc(String customerId);
    List<BookingEntity> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<BookingEntity> findAllByOrderByCreatedAtDesc();
    Optional<BookingEntity> findByReferenceCodeIgnoreCase(String referenceCode);
    boolean existsByReferenceCode(String referenceCode);

    @Query("""
        select count(b) > 0 from BookingEntity b
        where b.vehicleId = :vehicleId and (
            b.status in ('ACTIVE', 'RETURN_PENDING')
            or (b.status in ('CONFIRMED', 'READY_FOR_PICKUP') and b.returnDate > :now)
        )
    """)
    boolean hasActiveOrUpcomingRental(@Param("vehicleId") String vehicleId, @Param("now") Instant now);

    @Query("""
        SELECT b FROM BookingEntity b
        WHERE b.vehicleId = :vehicleId
          AND b.status IN :blockingStatuses
          AND b.pickupDate < :returnDate
          AND b.returnDate > :pickupDate
          AND (:excludeBookingId IS NULL OR b.id <> :excludeBookingId)
    """)
    List<BookingEntity> findConflictingBookings(
            @Param("vehicleId") String vehicleId,
            @Param("pickupDate") Instant pickupDate,
            @Param("returnDate") Instant returnDate,
            @Param("blockingStatuses") Collection<String> blockingStatuses,
            @Param("excludeBookingId") String excludeBookingId
    );
}
