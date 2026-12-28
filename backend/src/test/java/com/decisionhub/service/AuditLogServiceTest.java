package com.decisionhub.service;

import com.decisionhub.entity.AuditLog;
import com.decisionhub.entity.User;
import com.decisionhub.repository.AuditLogRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuditLogServiceTest {
    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private AuditLogService auditLogService;

    @Test
    void recordsAuditEventWithActorAndSeverity() {
        User actor = User.builder().id(7L).email("admin@example.com").name("Admin").build();
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(actor));

        auditLogService.record(
                "admin@example.com",
                "USER_ROLE_CHANGED",
                "USER_MANAGEMENT",
                12L,
                "Changed a user role.",
                "WARN"
        );

        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        AuditLog saved = logCaptor.getValue();
        assertEquals(actor, saved.getActor());
        assertEquals("USER_ROLE_CHANGED", saved.getAction());
        assertEquals("USER_MANAGEMENT", saved.getModule());
        assertEquals(12L, saved.getEntityId());
        assertEquals("WARN", saved.getSeverity());
    }

    @Test
    void recordsSystemEventWithoutActor() {
        auditLogService.record(null, "SYSTEM_EVENT", "SYSTEM", null, "System event.", "INFO");

        ArgumentCaptor<AuditLog> logCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(logCaptor.capture());
        assertEquals(null, logCaptor.getValue().getActor());
        assertEquals("SYSTEM", logCaptor.getValue().getModule());
    }
}
