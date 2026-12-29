package com.drivesphere.support.controller;

import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.dto.DomainDtos.SupportTicketDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.engagement.model.NotificationEntity;
import com.drivesphere.engagement.repository.NotificationRepository;
import com.drivesphere.support.model.FaqEntity;
import com.drivesphere.support.model.SupportMessageEntity;
import com.drivesphere.support.model.SupportTicketEntity;
import com.drivesphere.support.repository.FaqRepository;
import com.drivesphere.support.repository.SupportMessageRepository;
import com.drivesphere.support.repository.SupportTicketRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api")
public class SupportController {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final SupportTicketRepository ticketRepo;
    private final SupportMessageRepository messageRepo;
    private final FaqRepository faqRepo;
    private final NotificationRepository notificationRepo;
    private final IdentityService identityService;
    private final DomainMapper mapper;

    public SupportController(
            SupportTicketRepository ticketRepo,
            SupportMessageRepository messageRepo,
            FaqRepository faqRepo,
            NotificationRepository notificationRepo,
            IdentityService identityService,
            DomainMapper mapper
    ) {
        this.ticketRepo = ticketRepo;
        this.messageRepo = messageRepo;
        this.faqRepo = faqRepo;
        this.notificationRepo = notificationRepo;
        this.identityService = identityService;
        this.mapper = mapper;
    }

    @GetMapping("/support/tickets")
    @PreAuthorize("hasAnyRole('CUSTOMER_SUPPORT', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'OPERATIONS_STAFF', 'ANALYTICS_MANAGER')")
    public List<SupportTicketDto> listAllTickets() {
        return ticketRepo.findAllByOrderByUpdatedAtDesc().stream()
                .map(t -> mapper.toTicketDto(t, messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), true))
                .toList();
    }

    @GetMapping("/support/tickets/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public List<SupportTicketDto> listMyTickets(@AuthenticationPrincipal UserPrincipal principal) {
        String custId = identityService.resolveCustomerId(principal);
        return ticketRepo.findByCustomerIdOrderByUpdatedAtDesc(custId).stream()
                .map(t -> mapper.toTicketDto(t, messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), false))
                .toList();
    }

    @GetMapping("/support/tickets/{id}")
    public SupportTicketDto getTicket(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        boolean isCustomer = principal.role() == Role.CUSTOMER;
        if (isCustomer && !t.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to view this ticket");
        }
        return mapper.toTicketDto(t, messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), !isCustomer);
    }

    @PostMapping("/support/tickets")
    @Transactional
    public SupportTicketDto createTicket(@RequestBody Map<String, String> body, @AuthenticationPrincipal UserPrincipal principal) {
        String subject = body.getOrDefault("subject", "").trim();
        String description = body.getOrDefault("description", "").trim();
        if (subject.length() < 4 || description.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Subject and detailed description are required");
        }

        String custId = principal.role() == Role.CUSTOMER
                ? identityService.resolveCustomerId(principal)
                : body.getOrDefault("customerId", "cust-01");
        String custName = principal.role() == Role.CUSTOMER
                ? principal.name()
                : body.getOrDefault("customerName", "DriveSphere Customer");

        SupportTicketEntity t = new SupportTicketEntity();
        t.setId("tkt-" + UUID.randomUUID().toString().substring(0, 8));
        t.setTicketNumber("TKT-" + (8100 + RANDOM.nextInt(1800)));
        t.setCustomerId(custId);
        t.setCustomerName(custName);
        t.setBookingRef(body.get("bookingRef"));
        t.setCategory(body.getOrDefault("category", "GENERAL").toUpperCase());
        t.setPriority(body.getOrDefault("priority", "MEDIUM").toUpperCase());
        t.setStatus("OPEN");
        t.setAssignedTo("Meera Joshi");
        t.setSubject(subject);
        t.setDescription(description);
        t.setSlaDueAt(Instant.now().plus(24, ChronoUnit.HOURS));
        SupportTicketEntity saved = ticketRepo.save(t);

        SupportMessageEntity initial = new SupportMessageEntity();
        initial.setId("msg-" + UUID.randomUUID().toString().substring(0, 8));
        initial.setTicketId(saved.getId());
        initial.setSenderName(custName);
        initial.setSenderRole("CUSTOMER");
        initial.setMessage(description);
        initial.setInternal(false);
        messageRepo.save(initial);

        NotificationEntity n = new NotificationEntity();
        n.setId("notif-" + UUID.randomUUID().toString().substring(0, 8));
        n.setTargetRole("CUSTOMER_SUPPORT");
        n.setTitle("New Support Ticket: " + saved.getTicketNumber());
        n.setMessage(subject + " (" + saved.getPriority() + ")");
        n.setCategory("SUPPORT");
        n.setActionPath("/support/tickets");
        notificationRepo.save(n);

        return mapper.toTicketDto(saved, List.of(initial), principal.role() != Role.CUSTOMER);
    }

    @PostMapping("/support/tickets/{id}/messages")
    @Transactional
    public SupportTicketDto addMessage(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        boolean isCustomer = principal.role() == Role.CUSTOMER;
        if (isCustomer && !t.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to reply to this ticket");
        }
        String text = String.valueOf(body.getOrDefault("message", "")).trim();
        if (text.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, "Message cannot be empty");

        boolean isInternal = !isCustomer && Boolean.parseBoolean(String.valueOf(body.getOrDefault("isInternal", false)));
        SupportMessageEntity msg = new SupportMessageEntity();
        msg.setId("msg-" + UUID.randomUUID().toString().substring(0, 8));
        msg.setTicketId(t.getId());
        msg.setSenderName(principal.name());
        msg.setSenderRole(isCustomer ? "CUSTOMER" : "SUPPORT");
        msg.setMessage(text);
        msg.setInternal(isInternal);
        messageRepo.save(msg);

        if (!isCustomer && "OPEN".equals(t.getStatus()) && !isInternal) {
            t.setStatus("IN_PROGRESS");
        }
        t.setAssignedTo(isCustomer ? t.getAssignedTo() : principal.name());
        SupportTicketEntity saved = ticketRepo.save(t);
        return mapper.toTicketDto(saved, messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), !isCustomer);
    }

    @PatchMapping("/support/tickets/{id}/close")
    @Transactional
    public SupportTicketDto closeTicket(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        boolean isCustomer = principal.role() == Role.CUSTOMER;
        if (isCustomer && !t.getCustomerId().equals(identityService.resolveCustomerId(principal))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized");
        }
        t.setStatus("CLOSED");
        return mapper.toTicketDto(ticketRepo.save(t), messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), !isCustomer);
    }

    @PatchMapping("/support/tickets/{id}")
    @PreAuthorize("hasAnyRole('CUSTOMER_SUPPORT', 'SUPER_ADMIN')")
    @Transactional
    public SupportTicketDto updateTicket(
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Support ticket not found"));
        if (body.containsKey("status")) t.setStatus(String.valueOf(body.get("status")).toUpperCase());
        if (body.containsKey("priority")) t.setPriority(String.valueOf(body.get("priority")).toUpperCase());
        if (body.containsKey("assignedTo")) t.setAssignedTo(String.valueOf(body.get("assignedTo")));
        if (body.containsKey("satisfactionRating") && body.get("satisfactionRating") != null) {
            t.setSatisfactionRating(Integer.parseInt(String.valueOf(body.get("satisfactionRating"))));
        }
        return mapper.toTicketDto(ticketRepo.save(t), messageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()), true);
    }

    @GetMapping("/faqs")
    public List<FaqEntity> listFaqs() {
        return faqRepo.findByActiveTrueOrderBySortOrderAsc();
    }
}
