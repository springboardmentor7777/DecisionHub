package com.decisionhub.controller;

import com.decisionhub.dto.AuditLogResponse;
import com.decisionhub.service.AuditLogService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/logs")
@PreAuthorize("hasRole('ADMIN')")
public class AuditLogController {

    private final AuditLogService auditLogService;

    public AuditLogController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    public ResponseEntity<Page<AuditLogResponse>> getAuditLogs(
            @RequestParam(defaultValue = "ALL") String severity,
            @RequestParam(defaultValue = "ALL") String timeWindow,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(
                auditLogService.getAuditLogs(severity, timeWindow, page, size));
    }

    @DeleteMapping("/purge")
    public ResponseEntity<String> purgeOldAuditLogs(
            @RequestParam(defaultValue = "30") int olderThanDays) {
        long deletedCount = auditLogService.purgeOldAuditLogs(olderThanDays);

        return ResponseEntity.ok(
                "Successfully deleted " + deletedCount + " old audit logs");
    }
}