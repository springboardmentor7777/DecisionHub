package com.decisionhub.config;

import com.decisionhub.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuditLogInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(AuditLogInterceptor.class);

    private final AuditLogService auditLogService;

    public AuditLogInterceptor(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @Override
    public void afterCompletion(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler,
            Exception exception) {
        String uri = request.getRequestURI();

        // Do not audit the audit-log endpoints themselves.
        if (!uri.startsWith("/api/") || uri.startsWith("/api/admin/logs")) {
            return;
        }

        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

            String initiator = authentication != null
                    && authentication.isAuthenticated()
                    && authentication.getPrincipal() != null
                            ? authentication.getName()
                            : "ANONYMOUS";

            int status = response.getStatus();

            String level = status >= 500
                    ? "ERROR"
                    : status >= 400 ? "WARN" : "INFO";

            String endpointMethod = request.getMethod() + " " + uri;

            String actionSummary = "API request completed with HTTP status " + status;

            String rawPayload = "status=" + status;

            auditLogService.createAuditLog(
                    level,
                    initiator,
                    "API",
                    endpointMethod,
                    actionSummary,
                    rawPayload);

        } catch (Exception auditException) {
            // Audit failures must not break the original API response.
            log.error("Failed to save audit log for request: {}", uri,
                    auditException);
        }
    }
}