package com.decisionhub.dto;

import java.time.LocalDateTime;

public record AuditLogResponse(
        Long entryId,
        LocalDateTime recordedAt,
        String level,
        String initiator,
        String sourceZone,
        String endpointMethod,
        String actionSummary,
        String rawPayload) {
}