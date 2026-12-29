package com.drivesphere.auth.security;

import com.drivesphere.auth.model.Role;
import com.drivesphere.common.exception.ApiException;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class IdentityService {

    private final CustomerProfileRepository customerProfileRepository;
    private final OwnerProfileRepository ownerProfileRepository;

    public IdentityService(
            CustomerProfileRepository customerProfileRepository,
            OwnerProfileRepository ownerProfileRepository
    ) {
        this.customerProfileRepository = customerProfileRepository;
        this.ownerProfileRepository = ownerProfileRepository;
    }

    public CustomerProfileEntity requireCustomerProfile(UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return customerProfileRepository.findByUserId(principal.id())
                .or(() -> customerProfileRepository.findByEmailIgnoreCase(principal.email()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Customer profile not found for account"));
    }

    public String resolveCustomerId(UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return customerProfileRepository.findByUserId(principal.id())
                .or(() -> customerProfileRepository.findByEmailIgnoreCase(principal.email()))
                .map(CustomerProfileEntity::getId)
                .orElse(principal.id().toString());
    }

    public OwnerProfileEntity requireOwnerProfile(UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return ownerProfileRepository.findByUserId(principal.id())
                .or(() -> ownerProfileRepository.findByEmailIgnoreCase(principal.email()))
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Vehicle owner profile not found for account"));
    }

    public String resolveOwnerId(UserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        return ownerProfileRepository.findByUserId(principal.id())
                .or(() -> ownerProfileRepository.findByEmailIgnoreCase(principal.email()))
                .map(OwnerProfileEntity::getId)
                .orElse(principal.id().toString());
    }

    public boolean isStaffOrAdmin(UserPrincipal principal) {
        if (principal == null) return false;
        Role r = principal.role();
        return r != Role.CUSTOMER && r != Role.VEHICLE_OWNER;
    }
}
