package com.decisionhub.dto;

import java.time.LocalDateTime;

public class ReportResponse {

    private Long reportId;
    private String targetType;
    private Long targetId;
    private String reason;
    private String status;
    private LocalDateTime createdAt;
    private String reportedByEmail;
    private Long communityId;
    private String reviewedByEmail;
    private LocalDateTime reviewedAt;
    private String resolutionNote;

    public ReportResponse() {}

    public ReportResponse(Long reportId, String targetType, Long targetId,
                          String reason, String status, LocalDateTime createdAt,
                          String reportedByEmail) {
        this(reportId, targetType, targetId, reason, status, createdAt, reportedByEmail,
                null, null, null, null);
    }

    public ReportResponse(Long reportId, String targetType, Long targetId,
                          String reason, String status, LocalDateTime createdAt,
                          String reportedByEmail, Long communityId,
                          String reviewedByEmail, LocalDateTime reviewedAt,
                          String resolutionNote) {
        this.reportId = reportId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
        this.status = status;
        this.createdAt = createdAt;
        this.reportedByEmail = reportedByEmail;
        this.communityId = communityId;
        this.reviewedByEmail = reviewedByEmail;
        this.reviewedAt = reviewedAt;
        this.resolutionNote = resolutionNote;
    }

    public Long getReportId() { return reportId; }
    public void setReportId(Long reportId) { this.reportId = reportId; }

    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }

    public Long getTargetId() { return targetId; }
    public void setTargetId(Long targetId) { this.targetId = targetId; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getReportedByEmail() { return reportedByEmail; }
    public void setReportedByEmail(String reportedByEmail) { this.reportedByEmail = reportedByEmail; }

    public Long getCommunityId() { return communityId; }
    public void setCommunityId(Long communityId) { this.communityId = communityId; }

    public String getReviewedByEmail() { return reviewedByEmail; }
    public void setReviewedByEmail(String reviewedByEmail) { this.reviewedByEmail = reviewedByEmail; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }

    public String getResolutionNote() { return resolutionNote; }
    public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }
}
