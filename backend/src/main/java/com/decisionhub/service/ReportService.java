package com.decisionhub.service;

import com.decisionhub.dto.ApiDtos.CreateReportRequest;
import com.decisionhub.dto.ApiDtos.ReportDecisionRequest;
import com.decisionhub.dto.ApiDtos.ReportResponse;
import com.decisionhub.entity.AppUser;
import com.decisionhub.entity.BoardComment;
import com.decisionhub.entity.BoardVisibility;
import com.decisionhub.entity.ContentReport;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.ReportStatus;
import com.decisionhub.entity.ReportTargetType;
import com.decisionhub.entity.UserNotification;
import com.decisionhub.repository.BoardCommentRepository;
import com.decisionhub.repository.ContentReportRepository;
import com.decisionhub.repository.DecisionBoardRepository;
import com.decisionhub.repository.UserNotificationRepository;
import com.decisionhub.repository.UserRepository;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * User reports of comments and boards. Like moderation itself, reports only cover content on PUBLIC
 * boards: private boards stay private to their owners (and community members).
 */
@Service
public class ReportService {
    private final ContentReportRepository reports;
    private final UserRepository users;
    private final BoardCommentRepository comments;
    private final DecisionBoardRepository boards;
    private final AuditService audit;
    private final UserNotificationRepository notifications;

    public ReportService(ContentReportRepository reports, UserRepository users, BoardCommentRepository comments,
                         DecisionBoardRepository boards, AuditService audit,
                         UserNotificationRepository notifications) {
        this.reports = reports;
        this.users = users;
        this.comments = comments;
        this.boards = boards;
        this.audit = audit;
        this.notifications = notifications;
    }

    @Transactional
    public ReportResponse create(String reporterEmail, CreateReportRequest request) {
        AppUser reporter = users.findByEmailIgnoreCase(reporterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Long boardId;
        String summary;
        AppUser author;
        if (request.targetType() == ReportTargetType.COMMENT) {
            BoardComment comment = comments.findByIdAndBoard_Visibility(request.targetId(), BoardVisibility.PUBLIC)
                    .orElseThrow(() -> new ResourceNotFoundException("Content not found"));
            boardId = comment.getBoard().getId();
            summary = shorten(comment.getContent(), 200);
            author = comment.getAuthor();
        } else {
            DecisionBoard board = boards.findById(request.targetId())
                    .filter(found -> found.getVisibility() == BoardVisibility.PUBLIC)
                    .orElseThrow(() -> new ResourceNotFoundException("Content not found"));
            boardId = board.getId();
            summary = shorten(board.getTitle(), 200);
            author = board.getOwner();
        }

        if (author.getId().equals(reporter.getId())) {
            throw new IllegalArgumentException("You cannot report your own content");
        }
        if (reports.existsByReporter_IdAndTargetTypeAndTargetId(reporter.getId(), request.targetType(),
                request.targetId())) {
            throw new ConflictException("You have already reported this content");
        }

        String details = request.details() == null || request.details().isBlank() ? null : request.details().trim();
        ContentReport saved = reports.save(new ContentReport(reporter, request.targetType(), request.targetId(),
                boardId, summary, request.reason(), details));
        return toResponse(saved);
    }

    /** Newest first, at most 100. A null status returns reports of every status. */
    @Transactional(readOnly = true)
    public List<ReportResponse> list(ReportStatus status) {
        List<ContentReport> found = status == null
                ? reports.findTop100ByOrderByCreatedAtDesc()
                : reports.findTop100ByStatusOrderByCreatedAtDesc(status);
        return found.stream().map(ReportService::toResponse).toList();
    }

    @Transactional
    public ReportResponse review(long id, String reviewerEmail, ReportDecisionRequest request) {
        if (request.status() == ReportStatus.PENDING) {
            throw new IllegalArgumentException("status must be RESOLVED or DISMISSED");
        }
        ContentReport report = reports.findWithReporterById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found"));
        if (report.getStatus() != ReportStatus.PENDING) {
            throw new ConflictException("This report has already been reviewed");
        }
        String note = request.note() == null || request.note().isBlank() ? null : request.note().trim();
        report.review(request.status(), reviewerEmail, note);

        boolean resolved = request.status() == ReportStatus.RESOLVED;
        audit.record(reviewerEmail, resolved ? "REPORT_RESOLVED" : "REPORT_DISMISSED", "REPORT", report.getId(),
                report.getTargetType() + " " + report.getTargetId() + " (" + report.getReason() + ")");
        notifications.save(new UserNotification(report.getReporter(),
                resolved ? "A moderator reviewed your report and took action"
                        : "A moderator reviewed your report and found no violation", null));
        return toResponse(report);
    }

    /** Closes open reports about comments that were just removed (by a moderator). */
    @Transactional
    public void closeForRemovedComments(Collection<Long> commentIds, String actorEmail) {
        closeAll(reports.findAllByTargetTypeAndTargetIdInAndStatus(ReportTargetType.COMMENT, commentIds,
                ReportStatus.PENDING), actorEmail);
    }

    /** Closes open reports about a board that was just removed (by its owner or a moderator), and about its comments. */
    @Transactional
    public void closeForRemovedBoard(Long boardId, String actorEmail) {
        closeAll(reports.findAllByBoardIdAndStatus(boardId, ReportStatus.PENDING), actorEmail);
    }

    private void closeAll(List<ContentReport> open, String actorEmail) {
        for (ContentReport report : open) {
            report.review(ReportStatus.RESOLVED, actorEmail, "Content removed");
            notifications.save(new UserNotification(report.getReporter(),
                    "Content you reported has been removed", null));
        }
    }

    private static ReportResponse toResponse(ContentReport report) {
        return new ReportResponse(report.getId(), report.getTargetType(), report.getTargetId(), report.getBoardId(),
                report.getTargetSummary(), report.getReason(), report.getDetails(), report.getStatus(),
                report.getReporter().getId(), report.getReporter().getDisplayName(), report.getCreatedAt(),
                report.getReviewedBy(), report.getReviewedAt(), report.getReviewNote());
    }

    private static String shorten(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 3) + "...";
    }
}
