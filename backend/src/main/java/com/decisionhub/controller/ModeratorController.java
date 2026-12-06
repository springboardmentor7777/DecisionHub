package com.decisionhub.controller;

import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.dto.ReportResponse;
import com.decisionhub.dto.UpdateReportRequest;
import com.decisionhub.entity.Report;
import com.decisionhub.service.ModerationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/moderator")
public class ModeratorController {

    private final ModerationService moderationService;

    public ModeratorController(ModerationService moderationService) {
        this.moderationService = moderationService;
    }

    @GetMapping("/reports")
    @PreAuthorize("@communitySecurity.isAdmin(authentication) or !@communitySecurity.getModeratedCommunityIds(authentication.name).isEmpty()")
    public ResponseEntity<List<ReportResponse>> getReports(
            @RequestParam(required = false) Long communityId) {
        return ResponseEntity.ok(moderationService.getModeratorReports(communityId).stream()
                .map(this::toReportResponse)
                .toList());
    }

    @PatchMapping("/reports/{id}")
    @PreAuthorize("@communitySecurity.isAdmin(authentication) or !@communitySecurity.getModeratedCommunityIds(authentication.name).isEmpty()")
    public ResponseEntity<ReportResponse> reviewReport(
            @PathVariable Long id,
            @Valid @RequestBody UpdateReportRequest request) {
        Report updated = moderationService.reviewReport(
                id,
                request.getStatus(),
                request.getResolutionNote(),
                Boolean.TRUE.equals(request.getHideTarget()));
        return ResponseEntity.ok(toReportResponse(updated));
    }

    @GetMapping("/discussions")
    @PreAuthorize("@communitySecurity.isAdmin(authentication) or !@communitySecurity.getModeratedCommunityIds(authentication.name).isEmpty()")
    public ResponseEntity<List<DiscussionResponse>> getDiscussions(
            @RequestParam(required = false) Long communityId) {
        return ResponseEntity.ok(moderationService.getModeratorDiscussions(communityId));
    }

    @PatchMapping("/content/{targetType}/{targetId}/hide")
    @PreAuthorize("@communitySecurity.isAdmin(authentication) or !@communitySecurity.getModeratedCommunityIds(authentication.name).isEmpty()")
    public ResponseEntity<Map<String, Object>> hideContent(
            @PathVariable String targetType,
            @PathVariable Long targetId) {
        moderationService.setContentHidden(targetType, targetId, true);
        return ResponseEntity.ok(Map.of("targetType", targetType.toUpperCase(), "targetId", targetId, "hidden", true));
    }

    @PatchMapping("/content/{targetType}/{targetId}/restore")
    @PreAuthorize("@communitySecurity.isAdmin(authentication) or !@communitySecurity.getModeratedCommunityIds(authentication.name).isEmpty()")
    public ResponseEntity<Map<String, Object>> restoreContent(
            @PathVariable String targetType,
            @PathVariable Long targetId) {
        moderationService.setContentHidden(targetType, targetId, false);
        return ResponseEntity.ok(Map.of("targetType", targetType.toUpperCase(), "targetId", targetId, "hidden", false));
    }

    private ReportResponse toReportResponse(Report r) {
        return new ReportResponse(
                r.getReportId(),
                r.getTargetType(),
                r.getTargetId(),
                r.getReason(),
                r.getStatus(),
                r.getCreatedAt(),
                r.getReportedBy() != null ? r.getReportedBy().getEmail() : null,
                r.getCommunity() != null ? r.getCommunity().getCommunityId() : null,
                r.getReviewedBy() != null ? r.getReviewedBy().getEmail() : null,
                r.getReviewedAt(),
                r.getResolutionNote());
    }
}
