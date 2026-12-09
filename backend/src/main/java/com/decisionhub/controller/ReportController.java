package com.decisionhub.controller;

import com.decisionhub.dto.ApiDtos.CreateReportRequest;
import com.decisionhub.dto.ApiDtos.ReportDecisionRequest;
import com.decisionhub.dto.ApiDtos.ReportResponse;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.service.ReportService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ReportController {
    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    /** Any signed-in user can report a comment or public board. */
    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse create(@AuthenticationPrincipal UserDetails user,
                                 @Valid @RequestBody CreateReportRequest request) {
        return reports.create(user.getUsername(), request);
    }

    /** Optional filter: status=PENDING|RESOLVED|DISMISSED. */
    @GetMapping("/moderation/reports")
    @PreAuthorize("hasAnyRole('MODERATOR', 'ADMIN')")
    public List<ReportResponse> list(@RequestParam(required = false) String status) {
        return reports.list(RequestParams.parseEnum(ReportStatus.class, status, "status"));
    }

    @PatchMapping("/moderation/reports/{id}")
    @PreAuthorize("hasAnyRole('MODERATOR', 'ADMIN')")
    public ReportResponse review(@PathVariable long id, @AuthenticationPrincipal UserDetails moderator,
                                 @Valid @RequestBody ReportDecisionRequest request) {
        return reports.review(id, moderator.getUsername(), request);
    }
}
