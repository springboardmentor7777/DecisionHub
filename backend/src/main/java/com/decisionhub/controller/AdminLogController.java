package com.decisionhub.controller;

import com.decisionhub.entity.User;
import com.decisionhub.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/admin/logs")
@PreAuthorize("hasRole('ADMINISTRATOR')")
@RequiredArgsConstructor
public class AdminLogController {

    private static final Set<String> SEVERITIES = Set.of("INFO", "WARN", "ERROR");
    private static final String FROM = """
             FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
             WHERE a.severity = ANY(string_to_array(?, ',')) AND a.created_at >= ?
            """;

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String severity,
                                    @RequestParam(defaultValue = "0") int hours,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size,
                                    @RequestParam(defaultValue = "false") boolean oldestFirst) {
        if (page < 0 || page > 1_000_000 || size < 1 || size > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid page or size");
        }
        String levels = levels(severity);
        LocalDateTime since = since(hours);
        String order = oldestFirst ? "ASC" : "DESC";
        var items = jdbc.queryForList("""
                SELECT a.id, a.created_at AS "createdAt", a.severity, a.module, a.action, a.details,
                       a.ip_address AS "ipAddress", u.email AS actor, u.full_name AS "actorName"
                """ + FROM + " ORDER BY a.created_at " + order + ", a.id LIMIT ? OFFSET ?",
                levels, since, size, (long) page * size);
        Long total = jdbc.queryForObject("SELECT count(*)" + FROM, Long.class, levels, since);
        return Map.of("items", items, "total", total == null ? 0 : total, "page", page, "size", size);
    }

    @GetMapping("/analytics")
    public Map<String, Object> analytics(@RequestParam(required = false) String severity,
                                         @RequestParam(defaultValue = "0") int hours) {
        String levels = levels(severity);
        LocalDateTime since = since(hours);
        var bySeverity = jdbc.queryForList("SELECT a.severity AS name, count(*) AS total, min(a.created_at) AS first"
                + FROM + " GROUP BY a.severity ORDER BY a.severity", levels, since);
        long total = 0;
        LocalDateTime first = LocalDateTime.now();
        for (var row : bySeverity) {
            total += ((Number) row.get("total")).longValue();
            LocalDateTime earliest = ((java.sql.Timestamp) row.remove("first")).toLocalDateTime();
            if (earliest.isBefore(first)) first = earliest;
        }
        // Start at the first entry, so quiet days still show but empty history does not.
        long span = java.time.Duration.between(first, LocalDateTime.now()).toHours();
        String bucket = span <= 48 ? "hour" : span <= 24 * 90 ? "day" : "month";
        var traffic = jdbc.queryForList("""
                SELECT s.bucket AS "at", coalesce(c.total, 0) AS total
                FROM generate_series(date_trunc('%1$s', CAST(? AS timestamp)),
                                     date_trunc('%1$s', CAST(? AS timestamp)), interval '1 %1$s') AS s(bucket)
                LEFT JOIN (SELECT date_trunc('%1$s', a.created_at) AS bucket, count(*) AS total %2$s GROUP BY 1) c
                  ON c.bucket = s.bucket
                ORDER BY s.bucket
                """.formatted(bucket, FROM), first, LocalDateTime.now(), levels, since);
        return Map.of("total", total, "bySeverity", bySeverity, "bucket", bucket, "traffic", traffic,
                "modules", top("coalesce(a.module, 'Other')", levels, since),
                "actors", top("coalesce(u.email, 'Not signed in')", levels, since));
    }

    @DeleteMapping
    @Transactional
    public Map<String, Object> purge(@RequestParam int olderThanDays, @AuthenticationPrincipal User actor) {
        if (olderThanDays < 0 || olderThanDays > 3650) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose between 0 and 3650 days");
        }
        int deleted = jdbc.update("DELETE FROM audit_logs WHERE created_at < ?",
                LocalDateTime.now().minusDays(olderThanDays));
        // The purge itself always stays on record.
        audit.logAction(actor.getId(), "PURGE_LOGS", "Deleted " + deleted + " log entries "
                + (olderThanDays == 0 ? "(all history)" : "older than " + olderThanDays + " days"));
        return Map.of("deleted", deleted);
    }

    private List<Map<String, Object>> top(String column, String levels, LocalDateTime since) {
        return jdbc.queryForList("SELECT " + column + " AS name, count(*) AS total" + FROM
                + " GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 5", levels, since);
    }

    private static String levels(String severity) {
        if (severity == null || severity.isBlank()) return "INFO,WARN,ERROR";
        if (!SEVERITIES.contains(severity)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown severity");
        }
        return severity;
    }

    private static LocalDateTime since(int hours) {
        if (hours < 0 || hours > 24 * 3650) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid time window");
        }
        return hours == 0 ? LocalDateTime.of(1970, 1, 1, 0, 0) : LocalDateTime.now().minusHours(hours);
    }
}
