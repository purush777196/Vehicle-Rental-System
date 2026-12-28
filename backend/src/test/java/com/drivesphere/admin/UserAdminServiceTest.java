package com.drivesphere.admin;

import com.drivesphere.admin.dto.UserAdminDtos.UpdateUserStatusRequest;
import com.drivesphere.admin.service.AuditLogService;
import com.drivesphere.admin.service.UserAdminService;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.auth.security.UserPrincipal;
import com.drivesphere.common.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserAdminServiceTest {

    @Test
    void updateStatusRecordsAuditLog() {
        UserRepository repo = mock(UserRepository.class);
        AuditLogService audit = mock(AuditLogService.class);
        UserAdminService service = new UserAdminService(repo, audit);

        UUID actorId = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        UserPrincipal actor = new UserPrincipal(actorId, "Admin", "admin@drivesphere.in", "hash", Role.SUPER_ADMIN, AccountStatus.ACTIVE);
        User target = new User();
        target.setName("Aarav");
        target.setEmail("aarav@example.in");
        target.setRole(Role.CUSTOMER);
        target.setStatus(AccountStatus.ACTIVE);

        when(repo.findById(targetId)).thenReturn(Optional.of(target));
        when(repo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = service.updateStatus(actor, targetId, new UpdateUserStatusRequest(AccountStatus.SUSPENDED, "Fraud check"));
        assertEquals(AccountStatus.SUSPENDED, res.status());
        verify(audit).record(eq(actor), eq("USER_STATUS_CHANGED"), eq("USER"), eq(targetId.toString()), contains("Fraud check"));
    }

    @Test
    void cannotSuspendOwnAccount() {
        UserRepository repo = mock(UserRepository.class);
        AuditLogService audit = mock(AuditLogService.class);
        UserAdminService service = new UserAdminService(repo, audit);

        UUID id = UUID.randomUUID();
        UserPrincipal actor = new UserPrincipal(id, "Admin", "admin@drivesphere.in", "hash", Role.SUPER_ADMIN, AccountStatus.ACTIVE);

        ApiException ex = assertThrows(ApiException.class,
                () -> service.updateStatus(actor, id, new UpdateUserStatusRequest(AccountStatus.SUSPENDED, "Self test")));
        assertEquals(400, ex.getStatus().value());
    }
}
