package com.decisionhub.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "audit_logs")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false)
    private String action; // BAN_USER, DELETE_COMMENT, RESOLVE_REPORT, etc.

    @Column(nullable = false, columnDefinition = "TEXT")
    private String details;

    @Column(name = "ip_address")
    private String ipAddress;

    @Builder.Default
    @Column(nullable = false, length = 10)
    private String severity = "INFO"; // INFO, WARN, ERROR

    @Column(length = 100)
    private String module;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
