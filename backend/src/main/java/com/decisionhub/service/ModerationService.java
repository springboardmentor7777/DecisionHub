package com.decisionhub.service;

import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.entity.*;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import com.decisionhub.security.CommunitySecurity;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * Handles community-scoped moderation and global ADMIN moderation actions.
 */
@Service
public class ModerationService {

    private final ReportRepository reportRepository;
    private final DecisionRepository decisionRepository;
    private final CommentRepository commentRepository;
    private final DiscussionRepository discussionRepository;
    private final DiscussionCommentRepository discussionCommentRepository;
    private final UserRepository userRepository;
    private final CommunitySecurity communitySecurity;
    private final DiscussionService discussionService;
    @Nullable
    private final NotificationService notificationService;

    public ModerationService(
            ReportRepository reportRepository,
            DecisionRepository decisionRepository,
            CommentRepository commentRepository,
            DiscussionRepository discussionRepository,
            DiscussionCommentRepository discussionCommentRepository,
            UserRepository userRepository,
            CommunitySecurity communitySecurity,
            DiscussionService discussionService) {
        this(reportRepository, decisionRepository, commentRepository, discussionRepository,
                discussionCommentRepository, userRepository, communitySecurity, discussionService, null);
    }

    @Autowired
    public ModerationService(
            ReportRepository reportRepository,
            DecisionRepository decisionRepository,
            CommentRepository commentRepository,
            DiscussionRepository discussionRepository,
            DiscussionCommentRepository discussionCommentRepository,
            UserRepository userRepository,
            CommunitySecurity communitySecurity,
            DiscussionService discussionService,
            @Nullable NotificationService notificationService) {
        this.reportRepository = reportRepository;
        this.decisionRepository = decisionRepository;
        this.commentRepository = commentRepository;
        this.discussionRepository = discussionRepository;
        this.discussionCommentRepository = discussionCommentRepository;
        this.userRepository = userRepository;
        this.communitySecurity = communitySecurity;
        this.discussionService = discussionService;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public List<Report> getModeratorReports(Long communityId) {
        Authentication auth = requireAuthentication();
        if (communityId != null) {
            communitySecurity.requireModeratorOrAdmin(communityId);
            return reportRepository.findByCommunity_CommunityIdOrderByCreatedAtDesc(communityId);
        }
        if (communitySecurity.isAdmin(auth)) {
            return reportRepository.findAllByOrderByCreatedAtDesc();
        }
        Set<Long> moderatedIds = communitySecurity.getModeratedCommunityIds(auth.getName());
        if (moderatedIds.isEmpty()) {
            throw new AccessDeniedException("Moderator or administrator privileges required");
        }
        return reportRepository.findByCommunity_CommunityIdInOrderByCreatedAtDesc(moderatedIds);
    }

    @Transactional
    public Report reviewReport(Long reportId, String status, String resolutionNote, boolean hideTarget) {
        Authentication auth = requireAuthentication();
        Report report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found"));

        authorizeReportScope(report, auth);

        String normalizedStatus = normalizeModerationStatus(status);
        report.setStatus(normalizedStatus);
        if (resolutionNote != null) {
            report.setResolutionNote(resolutionNote.trim());
        }
        userRepository.findByEmail(auth.getName()).ifPresent(report::setReviewedBy);
        report.setReviewedAt(LocalDateTime.now());

        if (hideTarget && "RESOLVED".equals(normalizedStatus)) {
            setContentHidden(report.getTargetType(), report.getTargetId(), true);
        }

        Report saved = reportRepository.save(report);
        if (notificationService != null && saved.getReportedBy() != null) {
            String msg = "Your report #" + saved.getReportId() + " was marked " + normalizedStatus
                    + (hideTarget && "RESOLVED".equals(normalizedStatus) ? " (reported content hidden)" : "");
            notificationService.notifyUserSafe(
                    saved.getReportedBy().getUserId(),
                    msg,
                    "REPORT_MODERATION",
                    "REPORT",
                    saved.getReportId(),
                    "Report Moderation Outcome");
        }
        return saved;
    }

    @Transactional
    public void setContentHidden(String targetType, Long targetId, boolean hidden) {
        Authentication auth = requireAuthentication();
        if (targetType == null || targetType.isBlank()) {
            throw new IllegalArgumentException("Target type is required");
        }
        String normalized = targetType.trim().toUpperCase();

        switch (normalized) {
            case "DECISION" -> {
                Decision d = decisionRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Decision not found"));
                authorizeCommunityOrAdmin(d.getCommunity(), auth);
                d.setHidden(hidden);
                decisionRepository.save(d);
            }
            case "COMMENT" -> {
                Comment c = commentRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Comment not found"));
                Community community = c.getDecision() != null ? c.getDecision().getCommunity() : null;
                authorizeCommunityOrAdmin(community, auth);
                c.setHidden(hidden);
                commentRepository.save(c);
            }
            case "DISCUSSION" -> {
                Discussion disc = discussionRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Discussion not found"));
                authorizeCommunityOrAdmin(disc.getCommunity(), auth);
                disc.setHidden(hidden);
                discussionRepository.save(disc);
            }
            case "DISCUSSION_COMMENT" -> {
                DiscussionComment dc = discussionCommentRepository.findById(targetId)
                        .orElseThrow(() -> new ResourceNotFoundException("Discussion comment not found"));
                Discussion parentDiscussion = dc.getDiscussion();
                Community community = parentDiscussion != null ? parentDiscussion.getCommunity() : null;
                authorizeCommunityOrAdmin(community, auth);
                dc.setHidden(hidden);
                discussionCommentRepository.save(dc);
                if (parentDiscussion != null) {
                    long count = discussionCommentRepository
                            .countByDiscussion_IdAndIsHiddenFalse(parentDiscussion.getId());
                    parentDiscussion.setReplies((int) count);
                    discussionRepository.save(parentDiscussion);
                }
            }
            default -> throw new IllegalArgumentException("Content hiding is not supported for target type: " + targetType);
        }
    }

    @Transactional(readOnly = true)
    public List<DiscussionResponse> getModeratorDiscussions(Long communityId) {
        Authentication auth = requireAuthentication();
        if (communityId != null) {
            communitySecurity.requireModeratorOrAdmin(communityId);
            return discussionRepository.findByCommunity_CommunityIdOrderByCreatedAtDesc(communityId)
                    .stream().map(discussionService::toResponse).toList();
        }
        if (communitySecurity.isAdmin(auth)) {
            return discussionRepository.findAllByOrderByCreatedAtDesc()
                    .stream().map(discussionService::toResponse).toList();
        }
        Set<Long> moderatedIds = communitySecurity.getModeratedCommunityIds(auth.getName());
        if (moderatedIds.isEmpty()) {
            throw new AccessDeniedException("Moderator or administrator privileges required");
        }
        return discussionRepository.findByCommunity_CommunityIdInOrderByCreatedAtDesc(moderatedIds)
                .stream().map(discussionService::toResponse).toList();
    }

    private void authorizeReportScope(Report report, Authentication auth) {
        if (communitySecurity.isAdmin(auth)) {
            return;
        }
        Community community = report.getCommunity();
        if (community == null) {
            throw new AccessDeniedException("Only administrators can moderate global or non-community reports");
        }
        communitySecurity.requireModeratorOrAdmin(community.getCommunityId());
    }

    private void authorizeCommunityOrAdmin(Community community, Authentication auth) {
        if (communitySecurity.isAdmin(auth)) {
            return;
        }
        if (community == null) {
            throw new AccessDeniedException("Only administrators can moderate non-community content");
        }
        communitySecurity.requireModeratorOrAdmin(community.getCommunityId());
    }

    private String normalizeModerationStatus(String status) {
        if (status == null || status.isBlank()) {
            throw new IllegalArgumentException("Status is required");
        }
        String normalized = status.trim().toUpperCase();
        if (!Set.of("PENDING", "REVIEWED", "RESOLVED", "REJECTED").contains(normalized)) {
            throw new IllegalArgumentException("Invalid report status: " + status);
        }
        return normalized;
    }

    private Authentication requireAuthentication() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new AccessDeniedException("Authentication required");
        }
        return auth;
    }
}
