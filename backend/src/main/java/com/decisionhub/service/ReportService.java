package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class ReportService {

    private static final Set<String> ALLOWED_TARGET_TYPES =
            Set.of("DECISION", "COMMENT", "DISCUSSION", "DISCUSSION_COMMENT", "USER");
    private static final Set<String> ALLOWED_STATUSES =
            Set.of("PENDING", "REVIEWED", "RESOLVED", "REJECTED");

    private final ReportRepository reportRepository;
    private final UserRepository userRepository;
    private final DecisionRepository decisionRepository;
    private final CommentRepository commentRepository;
    private final DiscussionRepository discussionRepository;
    private final DiscussionCommentRepository discussionCommentRepository;
    @Nullable
    private final CommunityMemberRepository communityMemberRepository;
    @Nullable
    private final NotificationService notificationService;

    public ReportService(
            ReportRepository reportRepository,
            UserRepository userRepository,
            DecisionRepository decisionRepository,
            CommentRepository commentRepository,
            DiscussionRepository discussionRepository,
            DiscussionCommentRepository discussionCommentRepository) {
        this(reportRepository, userRepository, decisionRepository, commentRepository,
                discussionRepository, discussionCommentRepository, null, null);
    }

    @Autowired
    public ReportService(
            ReportRepository reportRepository,
            UserRepository userRepository,
            DecisionRepository decisionRepository,
            CommentRepository commentRepository,
            DiscussionRepository discussionRepository,
            DiscussionCommentRepository discussionCommentRepository,
            @Nullable CommunityMemberRepository communityMemberRepository,
            @Nullable NotificationService notificationService) {
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.decisionRepository = decisionRepository;
        this.commentRepository = commentRepository;
        this.discussionRepository = discussionRepository;
        this.discussionCommentRepository = discussionCommentRepository;
        this.communityMemberRepository = communityMemberRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public Report createReport(String targetType, Long targetId, String reason) {
        String normalizedType = normalizeTargetType(targetType);
        User user = requireCurrentUser();

        if (reportRepository.existsByReportedBy_UserIdAndTargetTypeAndTargetId(
                user.getUserId(), normalizedType, targetId)) {
            throw new IllegalStateException("You have already reported this content");
        }

        Report report = new Report();
        report.setReportedBy(user);
        report.setTargetType(normalizedType);
        report.setTargetId(targetId);
        report.setReason(reason);
        report.setStatus("PENDING");
        report.setCreatedAt(LocalDateTime.now());
        report.setCommunity(resolveTargetCommunity(normalizedType, targetId));

        Report saved = reportRepository.save(report);
        notifyCommunityModerators(saved, user);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Long> getMyReportedTargetIds(String targetType) {
        String normalizedType = normalizeTargetType(targetType);
        User user = requireCurrentUser();
        return reportRepository.findReportedTargetIds(user.getUserId(), normalizedType);
    }

    @Transactional(readOnly = true)
    public List<Report> getMyReports() {
        User user = requireCurrentUser();
        return reportRepository.findByReportedBy_UserIdOrderByCreatedAtDesc(user.getUserId());
    }

    private User requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String email = auth != null ? auth.getName() : null;
        if (email == null || email.isBlank()) {
            throw new ResourceNotFoundException("User not found");
        }
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private void notifyCommunityModerators(Report report, User reporter) {
        if (notificationService == null || report.getCommunity() == null) {
            return;
        }
        Community community = report.getCommunity();
        Long reporterId = reporter.getUserId();
        Set<Long> moderatorIds = new LinkedHashSet<>();

        if (community.getCreatedBy() != null && community.getCreatedBy().getUserId() != null) {
            moderatorIds.add(community.getCreatedBy().getUserId());
        }
        if (communityMemberRepository != null) {
            communityMemberRepository
                    .findByCommunity_CommunityIdAndRoleAndStatusOrderByJoinedAtAsc(
                            community.getCommunityId(),
                            CommunityRole.MODERATOR,
                            MembershipStatus.APPROVED)
                    .forEach(m -> {
                        if (m.getUser() != null && m.getUser().getUserId() != null) {
                            moderatorIds.add(m.getUser().getUserId());
                        }
                    });
        }

        for (Long modUserId : moderatorIds) {
            if (modUserId != null && !modUserId.equals(reporterId)) {
                notificationService.notifyUserSafe(
                        modUserId,
                        "New report #" + report.getReportId() + " (" + report.getTargetType()
                                + ") submitted in \"" + community.getCommunityName() + "\"",
                        "REPORT_CREATED",
                        "REPORT",
                        report.getReportId(),
                        "New Content Report in " + community.getCommunityName());
            }
        }
    }

    public List<Report> getAllReports() {
        return reportRepository.findAllByOrderByCreatedAtDesc();
    }

    public Report updateReportStatus(Long reportId, String status) {
        return updateReportStatus(reportId, status, null);
    }

    @Transactional
    public Report updateReportStatus(Long reportId, String status, String resolutionNote) {
        String normalizedStatus = normalizeStatus(status);
        Report report = reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found"));
        report.setStatus(normalizedStatus);
        if (resolutionNote != null) {
            report.setResolutionNote(resolutionNote.trim());
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getName() != null) {
            userRepository.findByEmail(auth.getName()).ifPresent(report::setReviewedBy);
        }
        report.setReviewedAt(LocalDateTime.now());
        return reportRepository.save(report);
    }

    public String normalizeTargetType(String targetType) {
        if (targetType == null || targetType.isBlank()) {
            throw new IllegalArgumentException("Target type is required");
        }
        String normalized = targetType.trim().toUpperCase();
        if (!ALLOWED_TARGET_TYPES.contains(normalized)) {
            throw new IllegalArgumentException("Unsupported report target type: " + targetType);
        }
        return normalized;
    }

    public String normalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Report status is required");
        }
        String normalized = status.trim().toUpperCase();
        if (!ALLOWED_STATUSES.contains(normalized)) {
            throw new IllegalArgumentException("Invalid report status: " + status);
        }
        return normalized;
    }

    private Community resolveTargetCommunity(String targetType, Long targetId) {
        if (targetId == null) return null;
        return switch (targetType) {
            case "DECISION" -> decisionRepository.findById(targetId)
                    .map(Decision::getCommunity).orElse(null);
            case "COMMENT" -> commentRepository.findById(targetId)
                    .map(Comment::getDecision)
                    .map(Decision::getCommunity).orElse(null);
            case "DISCUSSION" -> discussionRepository.findById(targetId)
                    .map(Discussion::getCommunity).orElse(null);
            case "DISCUSSION_COMMENT" -> discussionCommentRepository.findById(targetId)
                    .map(DiscussionComment::getDiscussion)
                    .map(Discussion::getCommunity).orElse(null);
            default -> null;
        };
    }
}
