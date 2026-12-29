package com.decisionhub.service;

import com.decisionhub.entity.User;
import jakarta.annotation.PreDestroy;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerMapping;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.*;

/**
 * Records API activity for the Admin Logs page.
 * Stores who, where and the outcome only: never request bodies, query strings or tokens.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ActivityLog {

    /** Set by the login endpoint, which has no signed-in user yet. */
    public static final String ACTOR_EMAIL = "decisionhub.activity.email";
    /** Set when a more specific audit entry was already written for the request. */
    public static final String ALREADY_LOGGED = "decisionhub.activity.logged";

    private final JdbcTemplate jdbc;

    // One background writer, so logging never delays or fails a request.
    private final ExecutorService writer = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(1000), task -> {
                Thread thread = new Thread(task, "activity-log");
                thread.setDaemon(true);
                return thread;
            }, (task, pool) -> log.warn("Activity log is full; one entry was skipped"));

    public void record(HttpServletRequest request, int status) {
        boolean read = "GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod());
        if (status < 400 && (read || request.getAttribute(ALREADY_LOGGED) != null)) {
            return;
        }
        Object handler = request.getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE);
        String module = handler instanceof HandlerMethod h ? h.getBeanType().getSimpleName() : "Security";
        String action = handler instanceof HandlerMethod h ? h.getMethod().getName() : "accessDenied";
        String path = request.getRequestURI();
        String details = request.getMethod() + " " + path.substring(0, Math.min(path.length(), 300))
                + " returned " + status;
        String email = (String) request.getAttribute(ACTOR_EMAIL);
        UUID user = currentUser();
        String ip = request.getRemoteAddr();
        LocalDateTime now = LocalDateTime.now();

        writer.execute(() -> {
            try {
                jdbc.update("""
                    INSERT INTO audit_logs(id, user_id, action, details, ip_address, created_at, severity, module)
                    VALUES (?, coalesce(CAST(? AS uuid), (SELECT id FROM users WHERE email = ?)), ?, ?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), user, email, action, details, ip, now, severity(status), module);
            } catch (Exception ex) {
                log.warn("Activity log entry was not saved: {}", ex.getClass().getSimpleName());
            }
        });
    }

    static String severity(int status) {
        return status >= 500 ? "ERROR" : status >= 400 ? "WARN" : "INFO";
    }

    private static UUID currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof User user ? user.getId() : null;
    }

    @PreDestroy
    void close() throws InterruptedException {
        writer.shutdown();
        writer.awaitTermination(5, TimeUnit.SECONDS);
    }
}
