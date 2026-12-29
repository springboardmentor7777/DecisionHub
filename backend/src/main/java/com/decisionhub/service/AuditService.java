package com.decisionhub.service;

import com.decisionhub.entity.AuditLog;
import com.decisionhub.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public void logAction(UUID userId, String action, String details) {
        String ip = null;
        String module = null;
        try {
            ServletRequestAttributes attrs = (ServletRequestAttributes)
                    RequestContextHolder.getRequestAttributes();
            if (attrs != null) {
                HttpServletRequest request = attrs.getRequest();
                ip = request.getRemoteAddr();
                // This entry replaces the general activity entry for the same request.
                request.setAttribute(ActivityLog.ALREADY_LOGGED, true);
                if (request.getAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE)
                        instanceof org.springframework.web.method.HandlerMethod handler) {
                    module = handler.getBeanType().getSimpleName();
                }
            }
        } catch (Exception ignored) {}

        AuditLog log = AuditLog.builder()
                .userId(userId)
                .action(action)
                .details(details)
                .ipAddress(ip)
                .module(module)
                .severity(action.startsWith("BAN_") || action.startsWith("PURGE_") ? "WARN" : "INFO")
                .createdAt(LocalDateTime.now())
                .build();
        auditLogRepository.save(log);
    }
}