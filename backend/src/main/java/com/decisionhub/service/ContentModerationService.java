package com.decisionhub.service;

import com.decisionhub.dto.ModerationDtos.ContentReportResponse;
import com.decisionhub.dto.ModerationDtos.CreateContentReportRequest;
import com.decisionhub.dto.ModerationDtos.ModerationAction;
import com.decisionhub.dto.ModerationDtos.ReviewContentReportRequest;
import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.entity.User;
import com.decisionhub.exception.BadRequestException;
import com.decisionhub.exception.DuplicateResourceException;
import com.decisionhub.exception.ForbiddenException;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.ContentReportRepository;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ContentModerationService {
    private final ContentReportRepository reportRepository;
    private final DiscussionCommentRepository commentRepository;
    private final UserRepository userRepository;
    private final DecisionBoardService boardService;
    private final AuditLogService auditLogService;

    @Transactional
    public ContentReportResponse reportComment(
            String email, Long commentId, CreateContentReportRequest request) {
        DiscussionComment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment not found"));
        boardService.accessibleBoard(email, comment.getDecision().getId());
        if (comment.getAuthor().getEmail().equals(email)) {
            throw new ForbiddenException("You cannot report your own comment");
        }

        User reporter = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (reportRepository.existsByReportedComment_IdAndReporter_Id(commentId, reporter.getId())) {
            throw new DuplicateResourceException("You have already reported this comment");
        }

        ContentReport report = new ContentReport();
        report.setReportedComment(comment);
        report.setReporter(reporter);
        report.setDecisionTitle(comment.getDecision().getTitle());
        report.setCommentAuthorName(comment.getAuthor().getName());
        report.setCommentText(comment.getText());
        report.setReason(request.reason());
        report.setDetails(request.details() == null || request.details().isBlank()
                ? null
                : request.details().trim());
        ContentReport savedReport = reportRepository.save(report);
        auditLogService.record(
                email,
                "COMMENT_REPORTED",
                "MODERATION",
                savedReport.getId(),
                "A discussion comment was reported for " + request.reason() + ".",
                "WARN"
        );
        return ContentReportResponse.from(savedReport);
    }

    @Transactional(readOnly = true)
    public List<ContentReportResponse> listReports(ReportStatus status) {
        List<ContentReport> reports = status == null
                ? reportRepository.findAllByOrderByCreatedAtDesc()
                : reportRepository.findAllByStatusOrderByCreatedAtAsc(status);
        return reports.stream().map(ContentReportResponse::from).toList();
    }

    @Transactional
    public ContentReportResponse reviewReport(
            String email, Long reportId, ReviewContentReportRequest request) {
        ContentReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Content report not found"));
        if (report.getStatus() != ReportStatus.OPEN) {
            throw new BadRequestException("This report has already been reviewed");
        }

        User moderator = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (request.action() == ModerationAction.REMOVE_CONTENT) {
            DiscussionComment comment = report.getReportedComment();
            if (comment != null) {
                commentRepository.delete(comment);
                report.setReportedComment(null);
            }
            report.setStatus(ReportStatus.REMOVED);
        } else {
            report.setStatus(ReportStatus.DISMISSED);
        }
        report.setReviewedBy(moderator);
        report.setReviewedAt(LocalDateTime.now());
        ContentReport reviewedReport = reportRepository.save(report);
        boolean removed = request.action() == ModerationAction.REMOVE_CONTENT;
        auditLogService.record(
                email,
                removed ? "REPORTED_COMMENT_REMOVED" : "REPORT_DISMISSED",
                "MODERATION",
                reportId,
                removed
                        ? "Removed reported comment and its replies."
                        : "Dismissed a content report.",
                removed ? "WARN" : "INFO"
        );
        return ContentReportResponse.from(reviewedReport);
    }
}
