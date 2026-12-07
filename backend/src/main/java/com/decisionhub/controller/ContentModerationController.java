package com.decisionhub.controller;

import com.decisionhub.dto.ModerationDtos.ContentReportResponse;
import com.decisionhub.dto.ModerationDtos.CreateContentReportRequest;
import com.decisionhub.dto.ModerationDtos.ReviewContentReportRequest;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.service.ContentModerationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ContentModerationController {
    private final ContentModerationService moderationService;

    @PostMapping("/api/reports/comments/{commentId}")
    @ResponseStatus(HttpStatus.CREATED)
    public ContentReportResponse reportComment(
            Authentication auth,
            @PathVariable Long commentId,
            @Valid @RequestBody CreateContentReportRequest request) {
        return moderationService.reportComment(auth.getName(), commentId, request);
    }

    @GetMapping("/api/moderator/reports")
    public List<ContentReportResponse> listReports(
            @RequestParam(required = false) ReportStatus status) {
        return moderationService.listReports(status);
    }

    @PatchMapping("/api/moderator/reports/{reportId}/review")
    public ContentReportResponse reviewReport(
            Authentication auth,
            @PathVariable Long reportId,
            @Valid @RequestBody ReviewContentReportRequest request) {
        return moderationService.reviewReport(auth.getName(), reportId, request);
    }
}
