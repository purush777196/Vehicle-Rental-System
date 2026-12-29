package com.drivesphere.common.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public final class DomainDtos {

    private DomainDtos() {}

    public record CoordinatesDto(BigDecimal lat, BigDecimal lng) {}

    public record BranchDto(
            String id,
            String name,
            String city,
            String state,
            String address,
            String phone,
            String openingHours,
            String managerName,
            Integer capacity,
            Integer activeVehicles,
            CoordinatesDto coordinates
    ) {}

    public record VehiclePricingDto(
            BigDecimal hourlyRate,
            BigDecimal dailyRate,
            BigDecimal weeklyRate,
            BigDecimal monthlyRate,
            BigDecimal weekendMultiplier,
            BigDecimal seasonalMultiplier,
            BigDecimal securityDeposit,
            Integer discountPercent,
            Integer minRentalHours,
            Integer maxRentalDays,
            BigDecimal extraKmRate,
            Integer includedKmPerDay
    ) {}

    public record VehicleDto(
            String id,
            String name,
            String brand,
            String model,
            Integer year,
            String category,
            String fuelType,
            String transmission,
            Integer seatingCapacity,
            String registrationNumber,
            String registrationDate,
            String registrationState,
            String registrationAuthority,
            String chassisNumber,
            String color,
            Integer engineCapacityCc,
            Integer luggageCapacityLitres,
            BigDecimal mileageKmpl,
            Integer odometerKm,
            Integer fuelLevelPercent,
            String branchId,
            String city,
            String locationName,
            String ownerId,
            String ownerName,
            String status,
            String approvalStatus,
            String approvalSubmittedAt,
            String approvalReviewedAt,
            String approvalRejectionReason,
            BigDecimal rating,
            Integer reviewCount,
            Integer totalTrips,
            List<String> images,
            List<String> features,
            VehiclePricingDto pricing,
            String insuranceProvider,
            String insurancePolicyNumber,
            String insuranceStartDate,
            String insuranceExpiry,
            String insuranceDocumentName,
            String registrationExpiry,
            String lastServiceDate,
            Integer nextServiceDueKm,
            List<String> blockedDates,
            boolean isFeatured,
            boolean isRecommended,
            boolean archived,
            Integer healthScore,
            String description
    ) {}

    public record CustomerProfileDto(
            String id,
            String name,
            String email,
            String phone,
            String dateOfBirth,
            String city,
            String state,
            String pinCode,
            String address,
            String drivingLicenceNumber,
            String drivingLicenceIssueDate,
            String drivingLicenceExpiry,
            String drivingLicenceCategory,
            String licencePreviewLabel,
            String licenceBackLabel,
            String verificationStatus,
            String verificationSubmittedAt,
            String verificationReviewedAt,
            String verificationRejectionReason,
            String emergencyContactName,
            String emergencyContactPhone,
            String joinedDate,
            Integer totalBookings,
            BigDecimal totalSpend,
            String loyaltyTier,
            String status,
            List<String> savedPaymentMasks,
            Map<String, Object> notificationPreferences
    ) {}

    public record SavedAddressDto(
            String id,
            String customerId,
            String label,
            String addressLine,
            String city,
            String state,
            String pinCode,
            String landmark,
            boolean isDefault,
            String createdAt,
            String updatedAt
    ) {}

    public record VehicleOwnerDto(
            String id,
            String name,
            String email,
            String phone,
            String businessName,
            String businessRegistrationNumber,
            String gstNumber,
            String panNumber,
            String bankAccountLast4,
            String businessAddress,
            String city,
            String state,
            String pinCode,
            String verificationStatus,
            String verificationRejectionReason,
            String joinedDate,
            Integer totalVehicles,
            BigDecimal totalEarnings,
            BigDecimal pendingPayout,
            BigDecimal rating,
            Integer acceptanceRate,
            List<Map<String, Object>> documents,
            Map<String, Object> onboarding
    ) {}

    public record BookingDto(
            String id,
            String referenceCode,
            String vehicleId,
            String vehicleName,
            String vehicleCategory,
            String vehicleRegistration,
            String customerId,
            String customerName,
            String customerPhone,
            String ownerId,
            String branchId,
            String pickupLocation,
            String returnLocation,
            String pickupAddress,
            String returnAddress,
            String pickupAddressLabel,
            String returnAddressLabel,
            String pickupDate,
            String returnDate,
            String durationType,
            Integer durationUnits,
            String status,
            String paymentStatus,
            List<String> addons,
            Map<String, Integer> addonQuantities,
            boolean additionalDriver,
            String additionalDriverName,
            String insurancePlan,
            BigDecimal baseAmount,
            BigDecimal addonsAmount,
            BigDecimal insuranceAmount,
            BigDecimal discountAmount,
            BigDecimal taxAmount,
            BigDecimal securityDeposit,
            BigDecimal lateFeeAmount,
            BigDecimal damageChargeAmount,
            BigDecimal totalAmount,
            String couponCode,
            String rewardVoucherCode,
            String cancellationReason,
            String cancellationRemarks,
            String cancelledAt,
            BigDecimal cancellationFeeAmount,
            BigDecimal refundAmount,
            String extensionRequestedTo,
            String extensionStatus,
            Map<String, Object> extensionRequest,
            List<Map<String, Object>> extensionHistory,
            Map<String, Object> rescheduleRequest,
            List<Map<String, Object>> rescheduleHistory,
            String createdAt,
            String otpCode,
            boolean waitlisted,
            List<Map<String, Object>> timeline,
            String notes
    ) {}

    public record PaymentTransactionDto(
            String id,
            String invoiceNumber,
            String bookingId,
            String bookingRef,
            String customerId,
            String customerName,
            String ownerId,
            String type,
            String method,
            BigDecimal amount,
            BigDecimal taxAmount,
            BigDecimal commissionAmount,
            String status,
            BigDecimal refundAmount,
            String createdAt,
            String referenceId,
            String notes
    ) {}

    public record InvoiceDto(
            String id,
            String invoiceNumber,
            String bookingId,
            String bookingRef,
            String customerId,
            String customerName,
            String vehicleName,
            BigDecimal baseAmount,
            BigDecimal addonsAmount,
            BigDecimal insuranceAmount,
            BigDecimal discountAmount,
            BigDecimal taxAmount,
            BigDecimal lateFeeAmount,
            BigDecimal damageChargeAmount,
            BigDecimal totalAmount,
            BigDecimal securityDeposit,
            BigDecimal paidAmount,
            String paymentStatus,
            String issuedAt
    ) {}

    public record RefundDto(
            String id,
            String bookingId,
            String bookingRef,
            String paymentId,
            String customerId,
            BigDecimal amount,
            String reason,
            String status,
            String approvedBy,
            String processedAt,
            String createdAt
    ) {}

    public record OwnerPayoutDto(
            String id,
            String ownerId,
            String bookingId,
            String bookingRef,
            BigDecimal grossAmount,
            BigDecimal commissionAmount,
            BigDecimal netPayoutAmount,
            String status,
            String settlementReference,
            String settledAt,
            String createdAt
    ) {}

    public record InspectionDto(
            String id,
            String bookingId,
            String bookingRef,
            String vehicleId,
            String vehicleName,
            String type,
            String inspectorName,
            String completedAt,
            Integer odometerKm,
            Integer fuelLevelPercent,
            Integer cleanlinessRating,
            String damageNotes,
            BigDecimal damageChargeAmount,
            BigDecimal extraKmCharges,
            BigDecimal fuelShortageCharges,
            BigDecimal lateFeeCharges,
            List<String> evidenceLabels,
            Map<String, Object> checklist,
            boolean customerAcknowledged
    ) {}

    public record MaintenanceRecordDto(
            String id,
            String vehicleId,
            String vehicleName,
            String vehicleRegistration,
            String type,
            String priority,
            String status,
            String serviceCenter,
            String technicianName,
            String scheduledDate,
            String completedDate,
            BigDecimal estimatedCost,
            BigDecimal actualCost,
            Integer odometerAtService,
            String description,
            List<String> partsUsed
    ) {}

    public record SupportMessageDto(
            String id,
            String senderName,
            String senderRole,
            String message,
            String timestamp,
            boolean isInternal
    ) {}

    public record SupportTicketDto(
            String id,
            String ticketNumber,
            String customerId,
            String customerName,
            String bookingRef,
            String category,
            String priority,
            String status,
            String assignedTo,
            String subject,
            String description,
            String createdAt,
            String updatedAt,
            String slaDueAt,
            Integer satisfactionRating,
            List<SupportMessageDto> messages
    ) {}

    public record ReviewDto(
            String id,
            String vehicleId,
            String vehicleName,
            String bookingId,
            String customerId,
            String customerName,
            Integer rating,
            Map<String, Integer> categoryRatings,
            String title,
            String comment,
            String createdAt,
            String updatedAt,
            String ownerReply,
            boolean verifiedRental
    ) {}

    public record NotificationDto(
            String id,
            String title,
            String message,
            String category,
            String targetRole,
            boolean read,
            String createdAt,
            String actionPath
    ) {}

    public record CouponDto(
            String id,
            String code,
            String description,
            String discountType,
            BigDecimal discountValue,
            BigDecimal maxDiscount,
            BigDecimal minOrderAmount,
            String validFrom,
            String validUntil,
            Integer usageLimit,
            Integer usageCount,
            boolean active,
            boolean firstTimeOnly
    ) {}

    public record StaffMemberDto(
            String id,
            String name,
            String email,
            String phone,
            String role,
            String branchId,
            String branchName,
            String department,
            String joinedDate,
            String status
    ) {}

    public record AuditLogDto(
            String id,
            String actorName,
            String actorRole,
            String action,
            String entityType,
            String entityId,
            String timestamp,
            String details
    ) {}
}
