package com.drivesphere.finance.controller;

import com.drivesphere.admin.service.AuditLogService;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.booking.service.BookingWorkflowService;
import com.drivesphere.booking.service.PricingService;
import com.drivesphere.common.dto.DomainDtos.*;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.engagement.model.NotificationEntity;
import com.drivesphere.engagement.repository.NotificationRepository;
import com.drivesphere.finance.model.*;
import com.drivesphere.finance.repository.*;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api")
public class FinanceController {

    private final PaymentRepository paymentRepo;
    private final InvoiceRepository invoiceRepo;
    private final RefundRepository refundRepo;
    private final OwnerPayoutRepository payoutRepo;
    private final BookingRepository bookingRepo;
    private final OwnerProfileRepository ownerRepo;
    private final NotificationRepository notificationRepo;
    private final PricingService pricingService;
    private final BookingWorkflowService bookingWorkflowService;
    private final IdentityService identityService;
    private final AuditLogService auditLogService;
    private final DomainMapper mapper;

    public FinanceController(
            PaymentRepository paymentRepo,
            InvoiceRepository invoiceRepo,
            RefundRepository refundRepo,
            OwnerPayoutRepository payoutRepo,
            BookingRepository bookingRepo,
            OwnerProfileRepository ownerRepo,
            NotificationRepository notificationRepo,
            PricingService pricingService,
            BookingWorkflowService bookingWorkflowService,
            IdentityService identityService,
            AuditLogService auditLogService,
            DomainMapper mapper
    ) {
        this.paymentRepo = paymentRepo;
        this.invoiceRepo = invoiceRepo;
        this.refundRepo = refundRepo;
        this.payoutRepo = payoutRepo;
        this.bookingRepo = bookingRepo;
        this.ownerRepo = ownerRepo;
        this.notificationRepo = notificationRepo;
        this.pricingService = pricingService;
        this.bookingWorkflowService = bookingWorkflowService;
        this.identityService = identityService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
    }

    @GetMapping("/payments")
    public List<PaymentTransactionDto> listPayments(@AuthenticationPrincipal UserPrincipal principal) {
        List<PaymentEntity> rows;
        if (principal.role() == Role.CUSTOMER) {
            rows = paymentRepo.findByCustomerIdOrderByCreatedAtDesc(identityService.resolveCustomerId(principal));
        } else if (principal.role() == Role.VEHICLE_OWNER) {
            rows = paymentRepo.findByOwnerIdOrderByCreatedAtDesc(identityService.resolveOwnerId(principal));
        } else {
            rows = paymentRepo.findAllByOrderByCreatedAtDesc();
        }
        return rows.stream().map(mapper::toPaymentDto).toList();
    }

    @GetMapping("/customers/me/payments")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<PaymentTransactionDto> listCustomerPayments(@AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        return paymentRepo.findByCustomerIdOrderByCreatedAtDesc(custId).stream()
                .filter(p -> !"OWNER_PAYOUT".equalsIgnoreCase(p.getType()))
                .map(mapper::toPaymentDto)
                .toList();
    }

    @PostMapping("/payments")
    @PreAuthorize("hasAnyRole('CUSTOMER', 'FINANCE_MANAGER', 'OPERATIONS_STAFF', 'SUPER_ADMIN')")
    @Transactional
    public PaymentTransactionDto recordSandboxPayment(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String idempotencyKey = body.get("idempotencyKey") != null ? String.valueOf(body.get("idempotencyKey")).trim() : null;
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            Optional<PaymentEntity> existing = paymentRepo.findByIdempotencyKey(idempotencyKey);
            if (existing.isPresent()) {
                return mapper.toPaymentDto(existing.get());
            }
        }

        String bookingId = String.valueOf(body.getOrDefault("bookingId", "")).trim();
        BookingEntity booking = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (principal.role() == Role.CUSTOMER && !booking.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only pay for your own booking");
        }

        String type = String.valueOf(body.getOrDefault("type", "RENTAL_PAYMENT")).toUpperCase();
        if ("RENTAL_PAYMENT".equals(type) && "PAID".equalsIgnoreCase(booking.getPaymentStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Duplicate payment prevented: booking is already PAID");
        }

        BigDecimal amount = body.containsKey("amount") && body.get("amount") != null
                ? new BigDecimal(String.valueOf(body.get("amount")))
                : booking.getTotalAmount();
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Payment amount must be positive");
        }

        BigDecimal commissionPct = pricingService.getPlatformCommissionPercent();
        BigDecimal commissionAmt = booking.getBaseAmount().multiply(commissionPct)
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);

        String invoiceNo = invoiceRepo.findByBookingId(booking.getId())
                .map(InvoiceEntity::getInvoiceNumber)
                .orElse("INV-DS-" + System.currentTimeMillis() % 1000000);

        PaymentEntity p = new PaymentEntity();
        p.setId("pay-" + UUID.randomUUID().toString().substring(0, 8));
        p.setInvoiceNumber(invoiceNo);
        p.setBookingId(booking.getId());
        p.setBookingRef(booking.getReferenceCode());
        p.setCustomerId(booking.getCustomerId());
        p.setCustomerName(booking.getCustomerName());
        p.setOwnerId(booking.getOwnerId());
        p.setType(type);
        p.setMethod(String.valueOf(body.getOrDefault("method", "UPI")).toUpperCase());
        p.setAmount(amount);
        p.setTaxAmount(booking.getTaxAmount());
        p.setCommissionAmount(commissionAmt);
        p.setStatus("SUCCESS");
        p.setReferenceId("SANDBOX-TXN-" + (100000 + Math.abs(p.getId().hashCode() % 900000)));
        p.setIdempotencyKey(idempotencyKey != null && !idempotencyKey.isBlank() ? idempotencyKey : null);
        p.setNotes(String.valueOf(body.getOrDefault("notes", "Sandbox simulated payment recorded")));
        PaymentEntity saved = paymentRepo.save(p);

        if ("RENTAL_PAYMENT".equals(type)) {
            booking.setPaymentStatus("PAID");
            bookingWorkflowService.appendTimeline(booking, booking.getStatus(), principal.name(),
                    "Sandbox payment received (₹" + amount + ")");
            bookingRepo.save(booking);
            createOrUpdateInvoice(booking, invoiceNo, amount, "PAID");
        }

        NotificationEntity n = new NotificationEntity();
        n.setId("notif-" + UUID.randomUUID().toString().substring(0, 8));
        n.setUserId(booking.getCustomerId());
        n.setTargetRole("CUSTOMER");
        n.setTitle("Payment Recorded: " + booking.getReferenceCode());
        n.setMessage("Sandbox payment of ₹" + amount + " recorded. Invoice " + invoiceNo + " is ready.");
        n.setCategory("PAYMENT");
        n.setActionPath("/customer/payments");
        notificationRepo.save(n);

        return mapper.toPaymentDto(saved);
    }

    @PatchMapping("/payments/{id}/status")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public PaymentTransactionDto updatePaymentStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        PaymentEntity p = paymentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Payment not found"));
        String status = body.getOrDefault("status", "SUCCESS").toUpperCase();
        p.setStatus(status);
        auditLogService.record(principal, "PAYMENT_STATUS_UPDATED", "PAYMENT", id, "Updated status to " + status);
        return mapper.toPaymentDto(paymentRepo.save(p));
    }

    @GetMapping("/invoices")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'BOOKING_MANAGER', 'OPERATIONS_STAFF', 'SUPER_ADMIN')")
    public List<InvoiceDto> listAllInvoices() {
        return invoiceRepo.findAllByOrderByIssuedAtDesc().stream().map(mapper::toInvoiceDto).toList();
    }

    @GetMapping("/customers/me/invoices")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<InvoiceDto> listMyInvoices(@AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        return invoiceRepo.findByCustomerIdOrderByIssuedAtDesc(custId).stream().map(mapper::toInvoiceDto).toList();
    }

    @PostMapping("/customers/me/invoices")
    @PreAuthorize("hasRole('CUSTOMER')")
    @Transactional
    public InvoiceDto generateMyInvoice(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        String bookingId = body.getOrDefault("bookingId", "").trim();
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!b.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to generate invoice for another customer's booking");
        }
        Optional<InvoiceEntity> existing = invoiceRepo.findByBookingId(b.getId());
        if (existing.isPresent()) return mapper.toInvoiceDto(existing.get());
        String invoiceNo = "INV-DS-" + b.getReferenceCode().replace("DS-", "");
        BigDecimal paid = "PAID".equalsIgnoreCase(b.getPaymentStatus()) ? b.getTotalAmount() : BigDecimal.ZERO;
        String invPayStatus = "PAID".equalsIgnoreCase(b.getPaymentStatus()) ? "PAID" : "UNPAID";
        return mapper.toInvoiceDto(createOrUpdateInvoice(b, invoiceNo, paid, invPayStatus));
    }

    @GetMapping("/invoices/booking/{bookingId}")
    public InvoiceDto getInvoiceByBooking(@PathVariable String bookingId, @AuthenticationPrincipal UserPrincipal principal) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (principal.role() == Role.CUSTOMER && !b.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized");
        }
        InvoiceEntity inv = invoiceRepo.findByBookingId(bookingId)
                .orElseGet(() -> createOrUpdateInvoice(b, "INV-DS-" + b.getReferenceCode().replace("DS-", ""),
                        "PAID".equalsIgnoreCase(b.getPaymentStatus()) ? b.getTotalAmount() : BigDecimal.ZERO,
                        "PAID".equalsIgnoreCase(b.getPaymentStatus()) ? "PAID" : "UNPAID"));
        return mapper.toInvoiceDto(inv);
    }

    @GetMapping("/refunds")
    public List<RefundDto> listRefunds(@AuthenticationPrincipal UserPrincipal principal) {
        List<RefundEntity> rows = principal.role() == Role.CUSTOMER
                ? refundRepo.findByCustomerIdOrderByCreatedAtDesc(identityService.resolveCustomerId(principal))
                : refundRepo.findAllByOrderByCreatedAtDesc();
        return rows.stream().map(mapper::toRefundDto).toList();
    }

    @PostMapping("/refunds")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'BOOKING_MANAGER', 'CUSTOMER_SUPPORT', 'SUPER_ADMIN')")
    @Transactional
    public RefundDto createRefund(@RequestBody Map<String, Object> body) {
        String bookingId = String.valueOf(body.getOrDefault("bookingId", ""));
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        BigDecimal amount = new BigDecimal(String.valueOf(body.getOrDefault("amount", "0")));
        if (amount.compareTo(BigDecimal.ZERO) <= 0 || amount.compareTo(b.getTotalAmount().add(b.getSecurityDeposit())) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Refund amount exceeds refundable total");
        }
        RefundEntity r = new RefundEntity();
        r.setId("ref-" + UUID.randomUUID().toString().substring(0, 8));
        r.setBookingId(b.getId());
        r.setBookingRef(b.getReferenceCode());
        r.setCustomerId(b.getCustomerId());
        r.setAmount(amount);
        r.setReason(String.valueOf(body.getOrDefault("reason", "Refund requested")));
        r.setStatus("REQUESTED");
        return mapper.toRefundDto(refundRepo.save(r));
    }

    @PatchMapping("/refunds/{id}/status")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public RefundDto updateRefundStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        RefundEntity r = refundRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Refund not found"));
        String nextStatus = body.getOrDefault("status", "APPROVED").toUpperCase();
        if (!Set.of("APPROVED", "PROCESSING", "COMPLETED", "REJECTED", "FAILED").contains(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid refund status: " + nextStatus);
        }
        r.setStatus(nextStatus);
        r.setApprovedBy(principal.name());
        if ("COMPLETED".equals(nextStatus)) {
            r.setProcessedAt(Instant.now());
            PaymentEntity tx = new PaymentEntity();
            tx.setId("pay-" + UUID.randomUUID().toString().substring(0, 8));
            tx.setInvoiceNumber("REF-" + r.getBookingRef());
            tx.setBookingId(r.getBookingId());
            tx.setBookingRef(r.getBookingRef());
            tx.setCustomerId(r.getCustomerId());
            tx.setCustomerName("Customer");
            tx.setOwnerId("own-01");
            tx.setType("REFUND");
            tx.setMethod("SANDBOX_BANK");
            tx.setAmount(r.getAmount());
            tx.setRefundAmount(r.getAmount());
            tx.setStatus("REFUNDED");
            tx.setReferenceId("SIM-REF-" + System.currentTimeMillis() % 1000000);
            tx.setNotes(r.getReason());
            paymentRepo.save(tx);
        }
        auditLogService.record(principal, "REFUND_" + nextStatus, "REFUND", id, "Amount ₹" + r.getAmount());
        return mapper.toRefundDto(refundRepo.save(r));
    }

    @GetMapping("/settlements")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'VEHICLE_OWNER', 'SUPER_ADMIN')")
    public List<OwnerPayoutDto> listSettlements(@AuthenticationPrincipal UserPrincipal principal) {
        List<OwnerPayoutEntity> rows = principal.role() == Role.VEHICLE_OWNER
                ? payoutRepo.findByOwnerIdOrderByCreatedAtDesc(identityService.resolveOwnerId(principal))
                : payoutRepo.findAllByOrderByCreatedAtDesc();
        return rows.stream().map(mapper::toPayoutDto).toList();
    }

    @PostMapping("/settlements/{bookingId}/settle")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'OPERATIONS_STAFF', 'SUPER_ADMIN')")
    @Transactional
    public BookingDto settleBooking(
            @PathVariable String bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingEntity b = bookingRepo.findById(bookingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found"));
        if (!"RETURN_PENDING".equals(b.getStatus()) && !"COMPLETED".equals(b.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Final settlement requires RETURN_PENDING status");
        }

        BigDecimal commissionPct = pricingService.getPlatformCommissionPercent();
        BigDecimal gross = b.getTotalAmount();
        BigDecimal commission = gross.multiply(commissionPct).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal netPayout = gross.subtract(commission).max(BigDecimal.ZERO);

        if (payoutRepo.findByBookingId(b.getId()).isEmpty()) {
            OwnerPayoutEntity payout = new OwnerPayoutEntity();
            payout.setId("out-" + UUID.randomUUID().toString().substring(0, 8));
            payout.setOwnerId(b.getOwnerId());
            payout.setBookingId(b.getId());
            payout.setBookingRef(b.getReferenceCode());
            payout.setGrossAmount(gross);
            payout.setCommissionAmount(commission);
            payout.setNetPayoutAmount(netPayout);
            payout.setStatus("SETTLED");
            payout.setSettlementReference("SETTLE-" + b.getReferenceCode());
            payout.setSettledAt(Instant.now());
            payoutRepo.save(payout);

            ownerRepo.findById(b.getOwnerId()).ifPresent(o -> {
                o.setTotalEarnings(o.getTotalEarnings().add(netPayout));
                ownerRepo.save(o);
            });
        }

        b.setPaymentStatus("PAID");
        if ("RETURN_PENDING".equals(b.getStatus())) {
            return bookingWorkflowService.transitionStatus(b.getId(), "COMPLETED", "Final settlement completed (Owner net ₹" + netPayout + ")", principal);
        }
        return mapper.toBookingDto(bookingRepo.save(b));
    }

    @PostMapping("/payouts/{ownerId}/release")
    @PreAuthorize("hasAnyRole('FINANCE_MANAGER', 'SUPER_ADMIN')")
    @Transactional
    public Map<String, Object> releaseOwnerPayout(
            @PathVariable String ownerId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        var owner = ownerRepo.findById(ownerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Owner not found"));
        BigDecimal released = owner.getPendingPayout();
        if (released.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No pending payout for this owner");
        }

        PaymentEntity tx = new PaymentEntity();
        tx.setId("pay-" + UUID.randomUUID().toString().substring(0, 8));
        tx.setInvoiceNumber("PAYOUT-" + ownerId.toUpperCase());
        tx.setBookingId("payout-" + ownerId);
        tx.setBookingRef("SETTLEMENT");
        tx.setCustomerId(owner.getId());
        tx.setCustomerName(owner.getBusinessName());
        tx.setOwnerId(owner.getId());
        tx.setType("OWNER_PAYOUT");
        tx.setMethod("NET_BANKING");
        tx.setAmount(released);
        tx.setStatus("SUCCESS");
        tx.setReferenceId("SIM-PAYOUT-" + System.currentTimeMillis() % 1000000);
        tx.setNotes("Sandbox owner payout released");
        paymentRepo.save(tx);

        owner.setTotalEarnings(owner.getTotalEarnings().add(released));
        owner.setPendingPayout(BigDecimal.ZERO);
        ownerRepo.save(owner);
        auditLogService.record(principal, "OWNER_PAYOUT_RELEASED", "OWNER", ownerId, "Released ₹" + released);
        return Map.of("ownerId", ownerId, "releasedAmount", released, "status", "SUCCESS");
    }

    private InvoiceEntity createOrUpdateInvoice(BookingEntity b, String invoiceNo, BigDecimal paid, String invPayStatus) {
        InvoiceEntity inv = invoiceRepo.findByBookingId(b.getId()).orElseGet(InvoiceEntity::new);
        if (inv.getId() == null) inv.setId("inv-" + UUID.randomUUID().toString().substring(0, 8));
        inv.setInvoiceNumber(invoiceNo);
        inv.setBookingId(b.getId());
        inv.setBookingRef(b.getReferenceCode());
        inv.setCustomerId(b.getCustomerId());
        inv.setCustomerName(b.getCustomerName());
        inv.setVehicleName(b.getVehicleName());
        inv.setBaseAmount(b.getBaseAmount());
        inv.setAddonsAmount(b.getAddonsAmount());
        inv.setInsuranceAmount(b.getInsuranceAmount());
        inv.setDiscountAmount(b.getDiscountAmount());
        inv.setTaxAmount(b.getTaxAmount());
        inv.setLateFeeAmount(b.getLateFeeAmount());
        inv.setDamageChargeAmount(b.getDamageChargeAmount());
        inv.setTotalAmount(b.getTotalAmount());
        inv.setSecurityDeposit(b.getSecurityDeposit());
        inv.setPaidAmount(paid);
        inv.setPaymentStatus(invPayStatus);
        return invoiceRepo.save(inv);
    }
}
