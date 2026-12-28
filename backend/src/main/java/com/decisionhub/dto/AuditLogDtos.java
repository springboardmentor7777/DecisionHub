package com.decisionhub.dto;

import com.decisionhub.entity.AuditLog;

import java.time.LocalDateTime;

public final class AuditLogDtos {
    private AuditLogDtos() {}

    public record AuditLogResponse(
            Long id,
            String actorName,
            String actorEmail,
            String action,
            String module,
            Long entityId,
            String description,
            String severity,
            String ipAddress,
            LocalDateTime createdAt
    ) {
        public static AuditLogResponse from(AuditLog log) {
            return new AuditLogResponse(
                    log.getId(),
                    log.getActor() == null ? "System" : log.getActor().getName(),
                    log.getActor() == null ? null : log.getActor().getEmail(),
                    log.getAction(),
                    log.getModule(),
                    log.getEntityId(),
                    log.getDescription(),
                    log.getSeverity(),
                    log.getIpAddress(),
                    log.getCreatedAt()
            );
        }
    }
}
