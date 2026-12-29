package com.drivesphere.owner.controller;

import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.security.IdentityService;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.dto.DomainDtos.VehicleDto;
import com.drivesphere.common.dto.DomainDtos.VehicleOwnerDto;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.common.util.DomainMapper;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import com.drivesphere.vehicle.service.VehicleCatalogService;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/owners")
public class OwnerController {

    private final IdentityService identityService;
    private final OwnerProfileRepository ownerRepo;
    private final VehicleRepository vehicleRepo;
    private final VehicleCatalogService catalogService;
    private final DomainMapper mapper;
    private final JsonHelper jsonHelper;

    public OwnerController(
            IdentityService identityService,
            OwnerProfileRepository ownerRepo,
            VehicleRepository vehicleRepo,
            VehicleCatalogService catalogService,
            DomainMapper mapper,
            JsonHelper jsonHelper
    ) {
        this.identityService = identityService;
        this.ownerRepo = ownerRepo;
        this.vehicleRepo = vehicleRepo;
        this.catalogService = catalogService;
        this.mapper = mapper;
        this.jsonHelper = jsonHelper;
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public List<VehicleOwnerDto> listOwners(@AuthenticationPrincipal UserPrincipal principal) {
        if (identityService.isStaffOrAdmin(principal)) {
            return ownerRepo.findAll().stream().map(mapper::toOwnerDto).toList();
        }
        OwnerProfileEntity self = identityService.requireOwnerProfile(principal);
        return List.of(mapper.toOwnerDto(self));
    }

    @GetMapping({"/me/profile", "/{ownerId}/profile"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN', 'FLEET_MANAGER', 'FINANCE_MANAGER')")
    public VehicleOwnerDto getOwnerProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        return mapper.toOwnerDto(owner);
    }

    @PutMapping({"/me/profile", "/{ownerId}/profile"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public VehicleOwnerDto updateOwnerProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId,
            @RequestBody Map<String, String> payload
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);

        if (payload.containsKey("name")) {
            String name = payload.get("name") == null ? "" : payload.get("name").trim();
            if (name.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Full name must be at least 2 characters");
            }
            owner.setName(name);
        }
        if (payload.containsKey("email")) {
            String email = payload.get("email") == null ? "" : payload.get("email").trim().toLowerCase();
            if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid email address");
            }
            ownerRepo.findByEmailIgnoreCase(email).ifPresent(existing -> {
                if (!existing.getId().equals(owner.getId())) {
                    throw new ApiException(HttpStatus.CONFLICT, "This email address is already registered to another owner");
                }
            });
            owner.setEmail(email);
        }
        if (payload.containsKey("phone")) {
            String phone = payload.get("phone") == null ? "" : payload.get("phone").trim();
            if (!phone.matches("^(?:\\+91[\\s-]?)?[6-9]\\d{9}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid 10-digit Indian mobile number");
            }
            owner.setPhone(phone);
        }
        if (payload.containsKey("businessName")) {
            String businessName = payload.get("businessName") == null ? "" : payload.get("businessName").trim();
            if (businessName.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Business name must be at least 2 characters");
            }
            owner.setBusinessName(businessName);
        }
        if (payload.containsKey("businessRegistrationNumber")) {
            owner.setBusinessRegistrationNumber(payload.get("businessRegistrationNumber") == null ? null : payload.get("businessRegistrationNumber").trim());
        }
        if (payload.containsKey("gstNumber")) owner.setGstNumber(payload.get("gstNumber"));
        if (payload.containsKey("panNumber")) owner.setPanNumber(payload.get("panNumber"));
        if (payload.containsKey("bankAccountLast4")) owner.setBankAccountLast4(payload.get("bankAccountLast4"));
        if (payload.containsKey("businessAddress")) {
            String addr = payload.get("businessAddress") == null ? "" : payload.get("businessAddress").trim();
            if (addr.length() < 5) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Business address must be at least 5 characters");
            }
            owner.setBusinessAddress(addr);
        }
        if (payload.containsKey("city")) {
            String city = payload.get("city") == null ? "" : payload.get("city").trim();
            if (city.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "City must be at least 2 characters");
            }
            owner.setCity(city);
        }
        if (payload.containsKey("state")) {
            String state = payload.get("state") == null ? "" : payload.get("state").trim();
            if (state.length() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "State must be at least 2 characters");
            }
            owner.setState(state);
        }
        if (payload.containsKey("pinCode")) {
            String pin = payload.get("pinCode") == null ? "" : payload.get("pinCode").trim();
            if (!pin.isEmpty() && !pin.matches("^[1-9]\\d{5}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a valid 6-digit Indian PIN code");
            }
            owner.setPinCode(pin);
        }
        return mapper.toOwnerDto(ownerRepo.save(owner));
    }

    @GetMapping({"/me/onboarding", "/{ownerId}/onboarding"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public Map<String, Object> getOnboarding(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        VehicleOwnerDto dto = mapper.toOwnerDto(owner);
        Map<String, Object> draft = dto.onboarding() != null
                ? new LinkedHashMap<>(dto.onboarding())
                : new LinkedHashMap<>();

        if (draft.isEmpty()) {
            draft.put("currentStep", 0);
            draft.put("name", owner.getName());
            draft.put("email", owner.getEmail());
            draft.put("phone", owner.getPhone());
            draft.put("businessName", owner.getBusinessName());
            draft.put("businessRegistrationNumber", owner.getBusinessRegistrationNumber() == null ? "" : owner.getBusinessRegistrationNumber());
            draft.put("gstNumber", owner.getGstNumber() == null ? "" : owner.getGstNumber());
            draft.put("businessAddress", owner.getBusinessAddress() == null ? "" : owner.getBusinessAddress());
            draft.put("city", owner.getCity() == null ? "" : owner.getCity());
            draft.put("state", owner.getState() == null ? "" : owner.getState());
            draft.put("pinCode", owner.getPinCode() == null ? "" : owner.getPinCode());
            draft.put("declarationAccepted", false);
        }

        if ("VERIFIED".equalsIgnoreCase(owner.getVerificationStatus())) {
            draft.put("status", "APPROVED");
        } else if ("REJECTED".equalsIgnoreCase(owner.getVerificationStatus())) {
            draft.put("status", "REJECTED");
        } else {
            String storedStatus = String.valueOf(draft.getOrDefault("status", "NOT_STARTED")).toUpperCase();
            if ("APPROVED".equals(storedStatus) || "VERIFIED".equals(storedStatus)) {
                storedStatus = "IN_PROGRESS";
            }
            draft.put("status", storedStatus);
        }
        return Map.of("owner", dto, "draft", draft);
    }

    @PutMapping("/{ownerId}/onboarding")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public Map<String, Object> saveOnboardingDraft(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @RequestBody Map<String, Object> draft
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        rejectSelfApprovalAttempt(principal, draft);

        Map<String, Object> sanitized = new LinkedHashMap<>(draft);
        String requestedStatus = String.valueOf(sanitized.getOrDefault("status", "IN_PROGRESS")).toUpperCase();
        if (!Set.of("NOT_STARTED", "IN_PROGRESS", "SUBMITTED").contains(requestedStatus)) {
            requestedStatus = "IN_PROGRESS";
        }
        if ("SUBMITTED".equals(requestedStatus) && !"PENDING".equalsIgnoreCase(owner.getVerificationStatus())) {
            requestedStatus = "IN_PROGRESS";
        }
        sanitized.put("status", requestedStatus);

        owner.setOnboardingJson(jsonHelper.toJson(sanitized));
        ownerRepo.save(owner);
        return sanitized;
    }

    @PostMapping("/{ownerId}/onboarding/submit")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public Map<String, Object> submitOnboarding(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @RequestBody Map<String, Object> draft
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        rejectSelfApprovalAttempt(principal, draft);

        boolean declarationAccepted = Boolean.parseBoolean(String.valueOf(draft.getOrDefault("declarationAccepted", false)));
        if (!declarationAccepted) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Declaration acceptance is required to submit onboarding");
        }
        String bizName = draft.get("businessName") == null ? "" : String.valueOf(draft.get("businessName")).trim();
        String bizAddr = draft.get("businessAddress") == null ? "" : String.valueOf(draft.get("businessAddress")).trim();
        if (bizName.length() < 2 || bizAddr.length() < 5) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Business name and valid business address are required");
        }

        Object rawDocs = draft.get("documents");
        if (rawDocs instanceof List<?> docList && !docList.isEmpty()) {
            boolean missingDoc = docList.stream().anyMatch(item -> {
                if (!(item instanceof Map<?, ?> m)) return false;
                boolean req = Boolean.parseBoolean(String.valueOf(m.get("required")));
                boolean checked = Boolean.parseBoolean(String.valueOf(m.get("checked")));
                return req && !checked;
            });
            if (missingDoc) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "All required onboarding documents must be confirmed");
            }
        }

        Map<String, Object> next = new LinkedHashMap<>(draft);
        next.put("status", "SUBMITTED");
        next.put("submittedAt", Instant.now().toString());
        if (draft.get("name") != null && !String.valueOf(draft.get("name")).isBlank()) {
            owner.setName(String.valueOf(draft.get("name")).trim());
        }
        if (draft.get("phone") != null && !String.valueOf(draft.get("phone")).isBlank()) {
            owner.setPhone(String.valueOf(draft.get("phone")).trim());
        }
        owner.setBusinessName(bizName);
        if (draft.get("businessRegistrationNumber") != null) {
            owner.setBusinessRegistrationNumber(String.valueOf(draft.get("businessRegistrationNumber")).trim());
        }
        if (draft.get("gstNumber") != null) owner.setGstNumber(String.valueOf(draft.get("gstNumber")).trim());
        owner.setBusinessAddress(bizAddr);
        if (draft.get("city") != null) owner.setCity(String.valueOf(draft.get("city")).trim());
        if (draft.get("state") != null) owner.setState(String.valueOf(draft.get("state")).trim());
        if (draft.get("pinCode") != null) owner.setPinCode(String.valueOf(draft.get("pinCode")).trim());
        owner.setVerificationStatus("PENDING");
        owner.setOnboardingJson(jsonHelper.toJson(next));
        ownerRepo.save(owner);
        return next;
    }

    private void rejectSelfApprovalAttempt(UserPrincipal principal, Map<String, Object> draft) {
        if (principal.role() == Role.SUPER_ADMIN) {
            return;
        }
        String reqStatus = String.valueOf(draft.getOrDefault("status", "")).trim().toUpperCase();
        String reqVerif = String.valueOf(draft.getOrDefault("verificationStatus", "")).trim().toUpperCase();
        if ("APPROVED".equals(reqStatus) || "VERIFIED".equals(reqStatus) || "VERIFIED".equals(reqVerif)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Owners cannot self-approve onboarding verification");
        }
    }

    @GetMapping({"/me/documents", "/{ownerId}/documents"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public List<Map<String, Object>> getDocuments(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        return jsonHelper.readValue(owner.getDocumentsJson(), new TypeReference<>() {}, List.of());
    }

    @PostMapping(value = "/{ownerId}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public Map<String, Object> uploadDocument(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @RequestParam String category,
            @RequestParam String documentType,
            @RequestPart MultipartFile file
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        if (file.getSize() > 5L * 1024L * 1024L) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Document exceeds 5 MB limit");
        }
        List<Map<String, Object>> docs = new ArrayList<>(
                jsonHelper.readValue(owner.getDocumentsJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
        );
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("id", "odoc-" + UUID.randomUUID().toString().substring(0, 8));
        doc.put("category", category);
        doc.put("documentType", documentType);
        doc.put("fileName", file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf");
        doc.put("fileSize", file.getSize());
        doc.put("fileSizeBytes", file.getSize());
        doc.put("mimeType", file.getContentType() != null ? file.getContentType() : "application/pdf");
        doc.put("status", "PENDING");
        doc.put("uploadedAt", Instant.now().toString());
        docs.add(0, doc);
        owner.setDocumentsJson(jsonHelper.toJson(docs));
        owner.setVerificationStatus("PENDING");
        ownerRepo.save(owner);
        return doc;
    }

    @PostMapping(value = "/{ownerId}/documents/{replaceDocId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public Map<String, Object> replaceDocument(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @PathVariable String replaceDocId,
            @RequestParam String category,
            @RequestParam String documentType,
            @RequestPart MultipartFile file
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        if (file.getSize() > 5L * 1024L * 1024L) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Document exceeds 5 MB limit");
        }
        List<Map<String, Object>> docs = new ArrayList<>(
                jsonHelper.readValue(owner.getDocumentsJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
        );
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("id", replaceDocId);
        doc.put("category", category);
        doc.put("documentType", documentType);
        doc.put("fileName", file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf");
        doc.put("fileSize", file.getSize());
        doc.put("fileSizeBytes", file.getSize());
        doc.put("mimeType", file.getContentType() != null ? file.getContentType() : "application/pdf");
        doc.put("status", "PENDING");
        doc.put("uploadedAt", Instant.now().toString());

        List<Map<String, Object>> updated = docs.stream()
                .map(d -> replaceDocId.equals(String.valueOf(d.get("id"))) ? doc : d)
                .toList();
        owner.setDocumentsJson(jsonHelper.toJson(updated));
        owner.setVerificationStatus("PENDING");
        ownerRepo.save(owner);
        return doc;
    }

    @DeleteMapping("/{ownerId}/documents/{docId}")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    @Transactional
    public void removeDocument(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @PathVariable String docId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        List<Map<String, Object>> docs = jsonHelper.readValue(owner.getDocumentsJson(), new TypeReference<List<Map<String, Object>>>() {}, List.of())
                .stream().filter(d -> !docId.equals(String.valueOf(d.get("id")))).toList();
        owner.setDocumentsJson(jsonHelper.toJson(docs));
        ownerRepo.save(owner);
    }

    @GetMapping("/{ownerId}/vehicles")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'FLEET_MANAGER', 'SUPER_ADMIN')")
    public List<VehicleDto> getOwnerVehicles(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        return vehicleRepo.findByOwnerIdOrderByCreatedAtDesc(owner.getId())
                .stream().map(mapper::toVehicleDto).toList();
    }

    @GetMapping({"/me/verification-status", "/{ownerId}/verification-status"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public VehicleOwnerDto getVerificationStatusDto(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        return mapper.toOwnerDto(owner);
    }

    @GetMapping({"/me/verification", "/{ownerId}/verification"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public Map<String, Object> getVerificationStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable(required = false) String ownerId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        return Map.of(
                "owner", mapper.toOwnerDto(owner),
                "verificationStatus", owner.getVerificationStatus(),
                "rejectionReason", owner.getVerificationRejectionReason() == null ? "" : owner.getVerificationRejectionReason()
        );
    }

    @GetMapping({"/{ownerId}/vehicles/{vehicleId}/approval", "/{ownerId}/vehicles/{vehicleId}/approval-status"})
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public VehicleDto getVehicleApproval(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @PathVariable String vehicleId
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        VehicleEntity v = vehicleRepo.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        if (!v.getOwnerId().equals(owner.getId()) && !identityService.isStaffOrAdmin(principal)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to view this vehicle");
        }
        return mapper.toVehicleDto(v);
    }

    @PutMapping("/{ownerId}/vehicles/{vehicleId}")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public VehicleDto updateOwnerVehicle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @PathVariable String vehicleId,
            @RequestBody Map<String, Object> patch
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        VehicleEntity v = vehicleRepo.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        if (!v.getOwnerId().equals(owner.getId()) && !identityService.isStaffOrAdmin(principal)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to edit another owner's vehicle");
        }
        return catalogService.updateVehicle(vehicleId, patch, principal);
    }

    @PatchMapping("/{ownerId}/vehicles/{vehicleId}/archive")
    @PreAuthorize("hasAnyRole('VEHICLE_OWNER', 'SUPER_ADMIN')")
    public VehicleDto archiveOwnerVehicle(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String ownerId,
            @PathVariable String vehicleId,
            @RequestBody Map<String, Object> body
    ) {
        OwnerProfileEntity owner = resolveAuthorizedOwner(principal, ownerId);
        VehicleEntity v = vehicleRepo.findById(vehicleId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Vehicle not found"));
        if (!v.getOwnerId().equals(owner.getId()) && !identityService.isStaffOrAdmin(principal)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to archive another owner's vehicle");
        }
        return catalogService.updateVehicle(vehicleId, Map.of("archived", body.getOrDefault("archived", true)), principal);
    }

    private OwnerProfileEntity resolveAuthorizedOwner(UserPrincipal principal, String ownerId) {
        if (ownerId == null || "me".equalsIgnoreCase(ownerId)) {
            return identityService.requireOwnerProfile(principal);
        }
        OwnerProfileEntity owner = ownerRepo.findById(ownerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Owner profile not found"));
        if (!identityService.isStaffOrAdmin(principal)) {
            String myOwnerId = identityService.resolveOwnerId(principal);
            if (!owner.getId().equals(myOwnerId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to access another owner's resources");
            }
        }
        return owner;
    }
}
