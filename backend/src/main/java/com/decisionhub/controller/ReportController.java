package com.decisionhub.controller;

import com.decisionhub.entity.Report;
import com.decisionhub.entity.User;
import com.decisionhub.repository.ReportRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/reports")  // 👈 Changed from /api/moderation/reports
@RequiredArgsConstructor
public class ReportController {

    private final ReportRepository reportRepository;
    private final UserRepository userRepository;

    // Any authenticated user can create a report
    @PostMapping
    public ResponseEntity<Report> createReport(@RequestBody Map<String, String> request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User reporter = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Authenticated user not found"));

        Report report = Report.builder()
                .reporterId(reporter.getId())
                .targetType(request.get("targetType"))
                .targetId(UUID.fromString(request.get("targetId")))
                .reason(request.get("reason"))
                .status("PENDING")
                .createdAt(LocalDateTime.now())
                .build();

        return ResponseEntity.ok(reportRepository.save(report));
    }

    // Only Moderators/Admins can view all reports
    @GetMapping
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    public ResponseEntity<List<Report>> getAllReports() {
        return ResponseEntity.ok(reportRepository.findAll());
    }

    // Only Moderators/Admins can resolve or reject
    @PostMapping("/{id}/resolve")
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    public ResponseEntity<String> resolveReport(@PathVariable UUID id) {
        Report report = findReport(id);
        report.setStatus("RESOLVED");
        reportRepository.save(report);
        return ResponseEntity.ok("Report resolved");
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    public ResponseEntity<String> rejectReport(@PathVariable UUID id) {
        Report report = findReport(id);
        report.setStatus("REJECTED");
        reportRepository.save(report);
        return ResponseEntity.ok("Report rejected");
    }

    private Report findReport(UUID id) {
        return reportRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Report not found: " + id));
    }
}