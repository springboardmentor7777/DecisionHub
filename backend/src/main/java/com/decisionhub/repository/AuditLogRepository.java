package com.decisionhub.repository;

import com.decisionhub.entity.AuditLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
    List<AuditLog> findTop500ByActionOrderByCreatedAtDesc(String action);
    List<AuditLog> findTop500ByActionNotOrderByCreatedAtDesc(String action);
    long deleteByAction(String action);
}