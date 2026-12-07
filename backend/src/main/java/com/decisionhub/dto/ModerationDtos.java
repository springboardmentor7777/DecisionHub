package com.decisionhub.dto;

import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.ReportReason;
import com.decisionhub.entity.ReportStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class ModerationDtos {
    private ModerationDtos() {}

    public record CreateContentReportRequest(
            @NotNull ReportReason reason,
            @Size(max = 1000) String details) {}

    public enum ModerationAction {
        DISMISS,
        REMOVE_CONTENT
    }

    public record ReviewContentReportRequest(@NotNull ModerationAction action) {}

    public record ContentReportResponse(
            Long id,
            Long commentId,
            String decisionTitle,
            String commentAuthorName,
            String commentText,
            String reporterName,
            ReportReason reason,
            String details,
            ReportStatus status,
            LocalDateTime createdAt,
            String reviewerName,
            LocalDateTime reviewedAt) {
        public static ContentReportResponse from(ContentReport report) {
            return new ContentReportResponse(
                    report.getId(),
                    report.getReportedComment() == null
                            ? null
                            : report.getReportedComment().getId(),
                    report.getDecisionTitle(),
                    report.getCommentAuthorName(),
                    report.getCommentText(),
                    report.getReporter().getName(),
                    report.getReason(),
                    report.getDetails(),
                    report.getStatus(),
                    report.getCreatedAt(),
                    report.getReviewedBy() == null
                            ? null
                            : report.getReviewedBy().getName(),
                    report.getReviewedAt());
        }
    }
}
