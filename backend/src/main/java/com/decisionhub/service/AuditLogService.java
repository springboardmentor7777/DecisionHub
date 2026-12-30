package com.decisionhub.service;

import com.decisionhub.dto.AuditLogResponse;
import com.decisionhub.entity.AuditLog;
import com.decisionhub.repository.AuditLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(readOnly = true)
    public Page<AuditLogResponse> getAuditLogs(
            String severity,
            String timeWindow,
            int page,
            int size) {
        if (page < 0) {
            throw new IllegalArgumentException("Page must not be negative");
        }

        if (size < 1 || size > 100) {
            throw new IllegalArgumentException("Page size must be between 1 and 100");
        }

        String normalizedSeverity = severity == null
                ? "ALL"
                : severity.trim().toUpperCase(Locale.ROOT);

        String normalizedWindow = timeWindow == null
                ? "ALL"
                : timeWindow.trim().toUpperCase(Locale.ROOT);

        if (!normalizedSeverity.equals("ALL")
                && !normalizedSeverity.equals("INFO")
                && !normalizedSeverity.equals("WARN")
                && !normalizedSeverity.equals("ERROR")) {
            throw new IllegalArgumentException("Invalid severity filter");
        }

        LocalDateTime cutoff = switch (normalizedWindow) {
            case "ALL" -> null;
            case "24H" -> LocalDateTime.now().minusHours(24);
            case "7D" -> LocalDateTime.now().minusDays(7);
            case "30D" -> LocalDateTime.now().minusDays(30);
            case "90D" -> LocalDateTime.now().minusDays(90);
            default -> throw new IllegalArgumentException("Invalid time window filter");
        };

        Specification<AuditLog> specification = (root, query, criteriaBuilder) -> {
            var predicates = criteriaBuilder.conjunction();

            if (!normalizedSeverity.equals("ALL")) {
                predicates = criteriaBuilder.and(
                        predicates,
                        criteriaBuilder.equal(root.get("level"), normalizedSeverity));
            }

            if (cutoff != null) {
                predicates = criteriaBuilder.and(
                        predicates,
                        criteriaBuilder.greaterThanOrEqualTo(
                                root.get("recordedAt"),
                                cutoff));
            }

            return predicates;
        };

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Direction.DESC, "recordedAt"));

        return auditLogRepository.findAll(specification, pageable)
                .map(this::toResponse);
    }

    @Transactional
    public long purgeOldAuditLogs(int olderThanDays) {
        if (olderThanDays < 1 || olderThanDays > 3650) {
            throw new IllegalArgumentException(
                    "olderThanDays must be between 1 and 3650");
        }

        LocalDateTime cutoff = LocalDateTime.now().minusDays(olderThanDays);

        return auditLogRepository.deleteByRecordedAtBefore(cutoff);
    }

    @Transactional
    public AuditLogResponse createAuditLog(
            String level,
            String initiator,
            String sourceZone,
            String endpointMethod,
            String actionSummary,
            String rawPayload) {
        AuditLog auditLog = new AuditLog();
        auditLog.setLevel(level);
        auditLog.setInitiator(initiator);
        auditLog.setSourceZone(sourceZone);
        auditLog.setEndpointMethod(endpointMethod);
        auditLog.setActionSummary(actionSummary);
        auditLog.setRawPayload(rawPayload);

        return toResponse(auditLogRepository.save(auditLog));
    }

    private AuditLogResponse toResponse(AuditLog auditLog) {
        return new AuditLogResponse(
                auditLog.getEntryId(),
                auditLog.getRecordedAt(),
                auditLog.getLevel(),
                auditLog.getInitiator(),
                auditLog.getSourceZone(),
                auditLog.getEndpointMethod(),
                auditLog.getActionSummary(),
                auditLog.getRawPayload());
    }
}