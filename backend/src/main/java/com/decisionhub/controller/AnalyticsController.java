package com.decisionhub.controller;

import com.decisionhub.dto.CommunityAnalyticsResponse;
import com.decisionhub.dto.CommunitySummaryMetric;
import com.decisionhub.dto.DiscussionAnalyticsResponse;
import com.decisionhub.dto.PlatformAnalyticsResponse;
import com.decisionhub.service.AnalyticsService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/api/admin/analytics")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PlatformAnalyticsResponse> getPlatformAnalytics(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(analyticsService.getPlatformAnalytics(startDate, endDate, days));
    }

    @GetMapping("/api/admin/analytics/communities")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<CommunitySummaryMetric>> getPlatformCommunityMetrics(
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(analyticsService.getPlatformCommunityMetrics(pageable));
    }

    @GetMapping("/api/communities/{communityId}/analytics")
    @PreAuthorize("@communitySecurity.canModerate(#communityId, authentication)")
    public ResponseEntity<CommunityAnalyticsResponse> getCommunityAnalytics(
            @PathVariable Long communityId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(
                analyticsService.getCommunityAnalytics(communityId, startDate, endDate, days));
    }

    @GetMapping("/api/discussions/analytics")
    public ResponseEntity<DiscussionAnalyticsResponse> getDiscussionAnalytics(
            @RequestParam(required = false) Long communityId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(
                analyticsService.getDiscussionAnalytics(communityId, startDate, endDate, days));
    }
}
