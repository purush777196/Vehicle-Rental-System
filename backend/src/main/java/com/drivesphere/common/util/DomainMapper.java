package com.drivesphere.common.util;

import com.drivesphere.admin.model.AuditLog;
import com.drivesphere.admin.model.StaffMemberEntity;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.common.dto.DomainDtos.*;
import com.drivesphere.customer.model.CustomerAddressEntity;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.engagement.model.CouponEntity;
import com.drivesphere.engagement.model.NotificationEntity;
import com.drivesphere.engagement.model.ReviewEntity;
import com.drivesphere.finance.model.InvoiceEntity;
import com.drivesphere.finance.model.OwnerPayoutEntity;
import com.drivesphere.finance.model.PaymentEntity;
import com.drivesphere.finance.model.RefundEntity;
import com.drivesphere.fleet.model.BranchEntity;
import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import com.drivesphere.operations.model.InspectionEntity;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.support.model.SupportMessageEntity;
import com.drivesphere.support.model.SupportTicketEntity;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;
import java.util.Map;

@Component
public class DomainMapper {

    private final JsonHelper jsonHelper;

    public DomainMapper(JsonHelper jsonHelper) {
        this.jsonHelper = jsonHelper;
    }

    public BranchDto toBranchDto(BranchEntity b) {
        return new BranchDto(
                b.getId(), b.getName(), b.getCity(), b.getState(), b.getAddress(),
                b.getPhone(), b.getOpeningHours(), b.getManagerName(),
                b.getCapacity(), b.getActiveVehicles(),
                new CoordinatesDto(b.getLat(), b.getLng())
        );
    }

    public VehicleDto toVehicleDto(VehicleEntity v) {
        return new VehicleDto(
                v.getId(), v.getName(), v.getBrand(), v.getModel(), v.getYear(),
                v.getCategory(), v.getFuelType(), v.getTransmission(), v.getSeatingCapacity(),
                v.getRegistrationNumber(), v.getRegistrationDate(), v.getRegistrationState(),
                v.getRegistrationAuthority(), v.getChassisNumber(), v.getColor(),
                v.getMileageKmpl(), v.getOdometerKm(), v.getFuelLevelPercent(),
                v.getBranchId(), v.getCity(), v.getLocationName(),
                v.getOwnerId(), v.getOwnerName(), v.getStatus(), v.getApprovalStatus(),
                v.getApprovalSubmittedAt(), v.getApprovalReviewedAt(), v.getApprovalRejectionReason(),
                v.getRating(), v.getReviewCount(), v.getTotalTrips(),
                jsonHelper.readStringList(v.getImagesJson()),
                jsonHelper.readStringList(v.getFeaturesJson()),
                new VehiclePricingDto(
                        v.getHourlyRate(), v.getDailyRate(), v.getWeeklyRate(), v.getMonthlyRate(),
                        v.getWeekendMultiplier(), v.getSeasonalMultiplier(), v.getSecurityDeposit(),
                        v.getDiscountPercent(), v.getMinRentalHours(), v.getMaxRentalDays(),
                        v.getExtraKmRate(), v.getIncludedKmPerDay()
                ),
                v.getInsuranceProvider(), v.getInsurancePolicyNumber(), v.getInsuranceStartDate(),
                v.getInsuranceExpiry(), v.getInsuranceDocumentName(), v.getRegistrationExpiry(),
                v.getLastServiceDate(), v.getNextServiceDueKm(),
                jsonHelper.readStringList(v.getBlockedDatesJson()),
                v.isFeatured(), v.isRecommended(), v.isArchived(), v.getHealthScore(),
                v.getDescription()
        );
    }

    public CustomerProfileDto toCustomerDto(CustomerProfileEntity c) {
        return new CustomerProfileDto(
                c.getId(), c.getName(), c.getEmail(), c.getPhone(), c.getDateOfBirth(),
                c.getCity(), c.getState(), c.getPinCode(), c.getAddress(),
                c.getDrivingLicenceNumber(), c.getDrivingLicenceIssueDate(), c.getDrivingLicenceExpiry(),
                c.getDrivingLicenceCategory(), c.getLicencePreviewLabel(), c.getLicenceBackLabel(),
                c.getVerificationStatus(), c.getVerificationSubmittedAt(), c.getVerificationReviewedAt(),
                c.getVerificationRejectionReason(), c.getEmergencyContactName(), c.getEmergencyContactPhone(),
                c.getJoinedDate(), c.getTotalBookings(), c.getTotalSpend(), c.getLoyaltyTier(),
                c.getStatus(), jsonHelper.readStringList(c.getSavedPaymentMasksJson()),
                jsonHelper.readValue(c.getNotificationPreferencesJson(), new TypeReference<>() {}, Collections.emptyMap())
        );
    }

    public SavedAddressDto toAddressDto(CustomerAddressEntity a) {
        return new SavedAddressDto(
                a.getId(), a.getCustomerId(), a.getLabel(), a.getAddressLine(),
                a.getCity(), a.getState(), a.getPinCode(), a.getLandmark(),
                a.isDefault(), a.getCreatedAt().toString(), a.getUpdatedAt().toString()
        );
    }

    public VehicleOwnerDto toOwnerDto(OwnerProfileEntity o) {
        List<Map<String, Object>> docs = jsonHelper.readValue(o.getDocumentsJson(), new TypeReference<>() {}, Collections.emptyList());
        Map<String, Object> onboarding = jsonHelper.readValue(o.getOnboardingJson(), new TypeReference<>() {}, null);
        return new VehicleOwnerDto(
                o.getId(), o.getName(), o.getEmail(), o.getPhone(), o.getBusinessName(),
                o.getBusinessRegistrationNumber(), o.getGstNumber(), o.getPanNumber(),
                o.getBankAccountLast4(), o.getBusinessAddress(), o.getCity(), o.getState(),
                o.getPinCode(), o.getVerificationStatus(), o.getVerificationRejectionReason(),
                o.getJoinedDate(), o.getTotalVehicles(), o.getTotalEarnings(), o.getPendingPayout(),
                o.getRating(), o.getAcceptanceRate(), docs, onboarding
        );
    }

    public BookingDto toBookingDto(BookingEntity b) {
        return new BookingDto(
                b.getId(), b.getReferenceCode(), b.getVehicleId(), b.getVehicleName(),
                b.getVehicleCategory(), b.getVehicleRegistration(), b.getCustomerId(),
                b.getCustomerName(), b.getCustomerPhone(), b.getOwnerId(), b.getBranchId(),
                b.getPickupLocation(), b.getReturnLocation(), b.getPickupAddress(),
                b.getReturnAddress(), b.getPickupAddressLabel(), b.getReturnAddressLabel(),
                b.getPickupDate().toString(), b.getReturnDate().toString(),
                b.getDurationType(), b.getDurationUnits(), b.getStatus(), b.getPaymentStatus(),
                jsonHelper.readStringList(b.getAddonsJson()),
                jsonHelper.readIntMap(b.getAddonQuantitiesJson()),
                b.isAdditionalDriver(), b.getAdditionalDriverName(), b.getInsurancePlan(),
                b.getBaseAmount(), b.getAddonsAmount(), b.getInsuranceAmount(),
                b.getDiscountAmount(), b.getTaxAmount(), b.getSecurityDeposit(),
                b.getLateFeeAmount(), b.getDamageChargeAmount(), b.getTotalAmount(),
                b.getCouponCode(), b.getRewardVoucherCode(), b.getCancellationReason(),
                b.getCancellationRemarks(), b.getCancelledAt() == null ? null : b.getCancelledAt().toString(),
                b.getCancellationFeeAmount(), b.getRefundAmount(),
                b.getExtensionRequestedTo() == null ? null : b.getExtensionRequestedTo().toString(),
                b.getExtensionStatus(),
                jsonHelper.readValue(b.getExtensionRequestJson(), new TypeReference<>() {}, null),
                jsonHelper.readValue(b.getExtensionHistoryJson(), new TypeReference<>() {}, Collections.emptyList()),
                jsonHelper.readValue(b.getRescheduleRequestJson(), new TypeReference<>() {}, null),
                jsonHelper.readValue(b.getRescheduleHistoryJson(), new TypeReference<>() {}, Collections.emptyList()),
                b.getCreatedAt().toString(), b.getOtpCode(), b.isWaitlisted(),
                jsonHelper.readValue(b.getTimelineJson(), new TypeReference<>() {}, Collections.emptyList()),
                b.getNotes()
        );
    }

    public PaymentTransactionDto toPaymentDto(PaymentEntity p) {
        return new PaymentTransactionDto(
                p.getId(), p.getInvoiceNumber(), p.getBookingId(), p.getBookingRef(),
                p.getCustomerId(), p.getCustomerName(), p.getOwnerId(), p.getType(),
                p.getMethod(), p.getAmount(), p.getTaxAmount(), p.getCommissionAmount(),
                p.getStatus(), p.getRefundAmount(), p.getCreatedAt().toString(),
                p.getReferenceId(), p.getNotes()
        );
    }

    public InvoiceDto toInvoiceDto(InvoiceEntity inv) {
        return new InvoiceDto(
                inv.getId(), inv.getInvoiceNumber(), inv.getBookingId(), inv.getBookingRef(),
                inv.getCustomerId(), inv.getCustomerName(), inv.getVehicleName(),
                inv.getBaseAmount(), inv.getAddonsAmount(), inv.getInsuranceAmount(),
                inv.getDiscountAmount(), inv.getTaxAmount(), inv.getLateFeeAmount(),
                inv.getDamageChargeAmount(), inv.getTotalAmount(), inv.getSecurityDeposit(),
                inv.getPaidAmount(), inv.getPaymentStatus(), inv.getIssuedAt().toString()
        );
    }

    public RefundDto toRefundDto(RefundEntity r) {
        return new RefundDto(
                r.getId(), r.getBookingId(), r.getBookingRef(), r.getPaymentId(), r.getCustomerId(),
                r.getAmount(), r.getReason(), r.getStatus(), r.getApprovedBy(),
                r.getProcessedAt() == null ? null : r.getProcessedAt().toString(),
                r.getCreatedAt().toString()
        );
    }

    public OwnerPayoutDto toPayoutDto(OwnerPayoutEntity p) {
        return new OwnerPayoutDto(
                p.getId(), p.getOwnerId(), p.getBookingId(), p.getBookingRef(),
                p.getGrossAmount(), p.getCommissionAmount(), p.getNetPayoutAmount(),
                p.getStatus(), p.getSettlementReference(),
                p.getSettledAt() == null ? null : p.getSettledAt().toString(),
                p.getCreatedAt().toString()
        );
    }

    public InspectionDto toInspectionDto(InspectionEntity i) {
        return new InspectionDto(
                i.getId(), i.getBookingId(), i.getBookingRef(), i.getVehicleId(),
                i.getVehicleName(), i.getType(), i.getInspectorName(), i.getCompletedAt().toString(),
                i.getOdometerKm(), i.getFuelLevelPercent(), i.getCleanlinessRating(),
                i.getDamageNotes(), i.getDamageChargeAmount(), i.getExtraKmCharges(),
                i.getFuelShortageCharges(), i.getLateFeeCharges(),
                jsonHelper.readStringList(i.getEvidenceLabelsJson()),
                jsonHelper.readValue(i.getChecklistJson(), new TypeReference<>() {}, Collections.emptyMap()),
                i.isCustomerAcknowledged()
        );
    }

    public MaintenanceRecordDto toMaintenanceDto(MaintenanceRecordEntity m) {
        return new MaintenanceRecordDto(
                m.getId(), m.getVehicleId(), m.getVehicleName(), m.getVehicleRegistration(),
                m.getType(), m.getPriority(), m.getStatus(), m.getServiceCenter(),
                m.getTechnicianName(), m.getScheduledDate(), m.getCompletedDate(),
                m.getEstimatedCost(), m.getActualCost(), m.getOdometerAtService(),
                m.getDescription(), jsonHelper.readStringList(m.getPartsUsedJson())
        );
    }

    public SupportTicketDto toTicketDto(SupportTicketEntity t, List<SupportMessageEntity> messages, boolean includeInternal) {
        List<SupportMessageDto> msgDtos = messages.stream()
                .filter(m -> includeInternal || !m.isInternal())
                .map(m -> new SupportMessageDto(
                        m.getId(), m.getSenderName(), m.getSenderRole(),
                        m.getMessage(), ts(m.getCreatedAt()), m.isInternal()
                ))
                .toList();
        return new SupportTicketDto(
                t.getId(), t.getTicketNumber(), t.getCustomerId(), t.getCustomerName(),
                t.getBookingRef(), t.getCategory(), t.getPriority(), t.getStatus(),
                t.getAssignedTo(), t.getSubject(), t.getDescription(),
                ts(t.getCreatedAt()), ts(t.getUpdatedAt()),
                t.getSlaDueAt() == null ? null : t.getSlaDueAt().toString(),
                t.getSatisfactionRating(), msgDtos
        );
    }

    public ReviewDto toReviewDto(ReviewEntity r) {
        return new ReviewDto(
                r.getId(), r.getVehicleId(), r.getVehicleName(), r.getBookingId(),
                r.getCustomerId(), r.getCustomerName(), r.getRating(),
                jsonHelper.readIntMap(r.getCategoryRatingsJson()),
                r.getTitle(), r.getComment(), ts(r.getCreatedAt()),
                ts(r.getUpdatedAt()), r.getOwnerReply(), r.isVerifiedRental()
        );
    }

    public NotificationDto toNotificationDto(NotificationEntity n) {
        return new NotificationDto(
                n.getId(), n.getTitle(), n.getMessage(), n.getCategory(),
                n.getTargetRole(), n.isRead(), ts(n.getCreatedAt()), n.getActionPath()
        );
    }

    public CouponDto toCouponDto(CouponEntity c) {
        return new CouponDto(
                c.getId(), c.getCode(), c.getDescription(), c.getDiscountType(),
                c.getDiscountValue(), c.getMaxDiscount(), c.getMinOrderAmount(),
                c.getValidFrom(), c.getValidUntil(), c.getUsageLimit(),
                c.getUsageCount(), c.isActive(), c.isFirstTimeOnly()
        );
    }

    public StaffMemberDto toStaffDto(StaffMemberEntity s) {
        return new StaffMemberDto(
                s.getId(), s.getName(), s.getEmail(), s.getPhone(), s.getRole(),
                s.getBranchId(), s.getBranchName(), s.getDepartment(), s.getJoinedDate(), s.getStatus()
        );
    }

    public AuditLogDto toAuditDto(AuditLog a) {
        return new AuditLogDto(
                a.getId().toString(), a.getActorEmail(), a.getActorRole(),
                a.getAction(), a.getTargetType(), a.getTargetId(),
                ts(a.getCreatedAt()), a.getDetails()
        );
    }

    private static String ts(java.time.Instant val) {
        return (val != null ? val : java.time.Instant.now()).toString();
    }
}
