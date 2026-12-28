package com.drivesphere.admin.service;

import com.drivesphere.admin.model.AuditLog;
import com.drivesphere.admin.repository.AuditLogRepository;
import com.drivesphere.auth.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public AuditLog record(UserPrincipal actor, String action, String targetType, String targetId, String details) {
        AuditLog log = new AuditLog();
        log.setActorId(actor.id());
        log.setActorEmail(actor.email());
        log.setActorRole(actor.role().name());
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setDetails(details);
        return auditLogRepository.save(log);
    }
}
