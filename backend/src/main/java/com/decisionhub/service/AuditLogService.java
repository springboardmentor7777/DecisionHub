package com.decisionhub.service;

import com.decisionhub.dto.AuditLogDtos.AuditLogResponse;
import com.decisionhub.entity.AuditLog;
import com.decisionhub.repository.AuditLogRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AuditLogService {
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<AuditLogResponse> latest() {
        return auditLogRepository.findTop250ByOrderByCreatedAtDesc().stream()
                .map(AuditLogResponse::from)
                .toList();
    }

    @Transactional
    public void record(
            String actorEmail,
            String action,
            String module,
            Long entityId,
            String description,
            String severity
    ) {
        AuditLog log = new AuditLog();
        if (actorEmail != null) {
            log.setActor(userRepository.findByEmail(actorEmail).orElse(null));
        }
        log.setAction(action);
        log.setModule(module);
        log.setEntityId(entityId);
        log.setDescription(description);
        log.setSeverity(severity);
        auditLogRepository.save(log);
    }
}
