package com.voltconnect.audit;

import com.voltconnect.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Writes security- and business-relevant actions to the append-only audit log. */
@Service
@RequiredArgsConstructor
public class AuditService {
    private final AuditLogRepository repository;

    public void log(String action, String entityType, Object entityId, String details) {
        AuditLog log = new AuditLog();
        CurrentUser.find().ifPresent(u -> {
            log.setUserId(u.id());
            log.setUserEmail(u.email());
        });
        fill(log, action, entityType, entityId, details);
        repository.save(log);
    }

    /** Variant for unauthenticated flows (login, registration) where the actor is known explicitly. */
    public void logAs(Long userId, String email, String action, String details) {
        AuditLog log = new AuditLog();
        log.setUserId(userId);
        log.setUserEmail(email);
        fill(log, action, "USER", userId, details);
        repository.save(log);
    }

    private void fill(AuditLog log, String action, String entityType, Object entityId, String details) {
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId == null ? null : String.valueOf(entityId));
        log.setDetails(details == null ? null : details.substring(0, Math.min(details.length(), 1000)));
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            log.setIpAddress(attrs.getRequest().getRemoteAddr());
        }
    }
}
