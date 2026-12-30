package com.decisionhub.service;

import com.decisionhub.dto.ApiDtos.AuditLogResponse;
import com.decisionhub.entity.AuditLog;
import com.decisionhub.repository.AuditLogRepository;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {
    private final AuditLogRepository logs;

    public AuditService(AuditLogRepository logs) {
        this.logs = logs;
    }

    /** Joins the caller's transaction, so the log entry is saved only if the action itself succeeds. */
    @Transactional
    public void record(String actorEmail, String action, String targetType, Long targetId, String details) {
        String safeDetails = details != null && details.length() > 500 ? details.substring(0, 500) : details;
        logs.save(new AuditLog(actorEmail, action, targetType, targetId, safeDetails));
    }

    @Transactional
    public void recordRequest(String actor, String module, String details, String severity, String ip) {
        AuditLog log = new AuditLog(actor, "API_REQUEST", "API", null, details);
        log.describe(severity, module, ip);
        logs.save(log);
    }

    /** Deletes request logs only. Sensitive actions are kept, and the purge itself is recorded. */
    @Transactional
    public void purgeRequests(String actorEmail) {
        long removed = logs.deleteByAction("API_REQUEST");
        record(actorEmail, "LOGS_PURGED", "AUDIT", null, removed + " request logs deleted");
    }

    /** Fetched separately so that heavy request traffic cannot hide the sensitive actions. */
    @Transactional(readOnly = true)
    public List<AuditLogResponse> recent() {
        return Stream.concat(logs.findTop500ByActionNotOrderByCreatedAtDesc("API_REQUEST").stream(),
                        logs.findTop500ByActionOrderByCreatedAtDesc("API_REQUEST").stream())
                .sorted(Comparator.comparing(AuditLog::getCreatedAt).reversed())
                .map(log -> new AuditLogResponse(log.getId(), log.getActorEmail(), log.getAction(),
                        log.getTargetType(), log.getTargetId(), log.getDetails(), log.getCreatedAt(),
                        log.getSeverity(), log.getModule(), log.getIpAddress()))
                .toList();
    }
}