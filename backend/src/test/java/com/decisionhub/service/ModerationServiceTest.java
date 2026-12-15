package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import com.decisionhub.security.CommunitySecurity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("ModerationService unit tests")
class ModerationServiceTest {

    @Mock private ReportRepository reportRepository;
    @Mock private DecisionRepository decisionRepository;
    @Mock private CommentRepository commentRepository;
    @Mock private DiscussionRepository discussionRepository;
    @Mock private DiscussionCommentRepository discussionCommentRepository;
    @Mock private UserRepository userRepository;
    @Mock private CommunitySecurity communitySecurity;
    @Mock private DiscussionService discussionService;

    @InjectMocks
    private ModerationService moderationService;

    private Community communityA;
    private User modA;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        communityA = new Community();
        communityA.setCommunityId(10L);

        modA = new User();
        modA.setUserId(1L);
        modA.setEmail("moda@decisionhub.com");
    }

    private void auth(String email, String role) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        email, null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
    }

    @Test
    @DisplayName("getModeratorReports() restricts non-admin moderators to their moderated communities")
    void getModeratorReports_scopedToModeratedCommunities() {
        auth("moda@decisionhub.com", "USER");
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("moda@decisionhub.com")).thenReturn(Set.of(10L));
        when(reportRepository.findByCommunity_CommunityIdInOrderByCreatedAtDesc(Set.of(10L)))
                .thenReturn(List.of(new Report()));

        List<Report> reports = moderationService.getModeratorReports(null);

        assertEquals(1, reports.size());
        verify(reportRepository).findByCommunity_CommunityIdInOrderByCreatedAtDesc(Set.of(10L));
        verify(reportRepository, never()).findAllByOrderByCreatedAtDesc();
    }

    @Test
    @DisplayName("Community moderator cannot list reports for an unassigned community")
    void getModeratorReports_crossCommunity_forbidden() {
        auth("moda@decisionhub.com", "USER");
        doThrow(new AccessDeniedException("Forbidden"))
                .when(communitySecurity).requireModeratorOrAdmin(20L);

        assertThrows(AccessDeniedException.class, () -> moderationService.getModeratorReports(20L));
        verifyNoInteractions(reportRepository);
    }

    @Test
    @DisplayName("ADMIN can list reports across the platform")
    void getModeratorReports_adminGetsAllReports() {
        auth("admin@decisionhub.com", "ADMIN");
        List<Report> expected = List.of(new Report(), new Report());
        when(communitySecurity.isAdmin(any())).thenReturn(true);
        when(reportRepository.findAllByOrderByCreatedAtDesc()).thenReturn(expected);

        assertEquals(expected, moderationService.getModeratorReports(null));
        verify(reportRepository).findAllByOrderByCreatedAtDesc();
        verify(reportRepository, never()).findByCommunity_CommunityIdInOrderByCreatedAtDesc(anySet());
    }

    @Test
    @DisplayName("A user with no moderated communities cannot list moderator reports")
    void getModeratorReports_userWithoutCommunities_forbidden() {
        auth("bob@decisionhub.com", "USER");
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("bob@decisionhub.com")).thenReturn(Set.of());

        assertThrows(AccessDeniedException.class, () -> moderationService.getModeratorReports(null));
        verifyNoInteractions(reportRepository);
    }

    @Test
    @DisplayName("reviewReport() with RESOLVED and hideTarget=true hides target Decision")
    void reviewReport_resolvedAndHide_hidesTargetDecision() {
        auth("moda@decisionhub.com", "USER");

        Report report = new Report();
        report.setReportId(1L);
        report.setTargetType("DECISION");
        report.setTargetId(5L);
        report.setCommunity(communityA);
        report.setStatus("PENDING");

        Decision decision = new Decision();
        decision.setDecisionId(5L);
        decision.setCommunity(communityA);
        decision.setHidden(false);

        when(reportRepository.findById(1L)).thenReturn(Optional.of(report));
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(userRepository.findByEmail("moda@decisionhub.com")).thenReturn(Optional.of(modA));
        when(decisionRepository.findById(5L)).thenReturn(Optional.of(decision));
        when(reportRepository.save(any(Report.class))).thenAnswer(inv -> inv.getArgument(0));

        Report updated = moderationService.reviewReport(1L, "RESOLVED", "Violates guidelines", true);

        assertEquals("RESOLVED", updated.getStatus());
        assertEquals("Violates guidelines", updated.getResolutionNote());
        assertTrue(decision.isHidden());
        verify(decisionRepository).save(decision);
        verify(communitySecurity, atLeastOnce()).requireModeratorOrAdmin(10L);
    }

    @Test
    @DisplayName("Non-admin moderator cannot review non-community global reports")
    void reviewReport_globalReport_forbiddenForCommunityModerator() {
        auth("moda@decisionhub.com", "USER");

        Report globalReport = new Report();
        globalReport.setReportId(2L);
        globalReport.setCommunity(null);

        when(reportRepository.findById(2L)).thenReturn(Optional.of(globalReport));
        when(communitySecurity.isAdmin(any())).thenReturn(false);

        assertThrows(AccessDeniedException.class,
                () -> moderationService.reviewReport(2L, "REJECTED", "Dismissed", false));
    }

    @Test
    @DisplayName("reviewReport rejects unsupported status before saving")
    void reviewReport_invalidStatus_rejected() {
        auth("moda@decisionhub.com", "USER");
        Report report = new Report();
        report.setCommunity(communityA);
        when(reportRepository.findById(4L)).thenReturn(Optional.of(report));
        when(communitySecurity.isAdmin(any())).thenReturn(false);

        assertThrows(IllegalArgumentException.class,
                () -> moderationService.reviewReport(4L, "ARCHIVED", null, false));
        verify(reportRepository, never()).save(any());
    }

    @Test
    @DisplayName("setContentHidden supports decision, comment, and discussion targets")
    void setContentHidden_supportedTargets() {
        auth("moda@decisionhub.com", "USER");
        Decision decision = new Decision();
        decision.setCommunity(communityA);
        Comment comment = new Comment();
        comment.setDecision(decision);
        Discussion discussion = new Discussion();
        discussion.setCommunity(communityA);
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(decisionRepository.findById(1L)).thenReturn(Optional.of(decision));
        when(commentRepository.findById(2L)).thenReturn(Optional.of(comment));
        when(discussionRepository.findById(3L)).thenReturn(Optional.of(discussion));

        moderationService.setContentHidden(" decision ", 1L, true);
        moderationService.setContentHidden("COMMENT", 2L, true);
        moderationService.setContentHidden("discussion", 3L, true);

        assertTrue(decision.isHidden());
        assertTrue(comment.isHidden());
        assertTrue(discussion.isHidden());
        verify(communitySecurity, times(3)).requireModeratorOrAdmin(10L);
        verify(decisionRepository).save(decision);
        verify(commentRepository).save(comment);
        verify(discussionRepository).save(discussion);
    }

    @Test
    @DisplayName("Hiding a discussion comment refreshes its visible reply count")
    void setContentHidden_discussionComment_updatesReplyCount() {
        auth("moda@decisionhub.com", "USER");
        Discussion parent = new Discussion();
        parent.setCommunity(communityA);
        DiscussionComment reply = new DiscussionComment();
        reply.setDiscussion(parent);
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(discussionCommentRepository.findById(8L)).thenReturn(Optional.of(reply));
        when(discussionCommentRepository.countByDiscussion_IdAndIsHiddenFalse(any())).thenReturn(2L);

        moderationService.setContentHidden("DISCUSSION_COMMENT", 8L, true);

        assertTrue(reply.isHidden());
        assertEquals(2, parent.getReplies());
        verify(discussionCommentRepository).save(reply);
        verify(discussionRepository).save(parent);
    }

    @Test
    @DisplayName("setContentHidden rejects missing and unsupported target types")
    void setContentHidden_invalidTargetType_rejected() {
        auth("moda@decisionhub.com", "USER");

        assertThrows(IllegalArgumentException.class,
                () -> moderationService.setContentHidden("  ", 1L, true));
        assertThrows(IllegalArgumentException.class,
                () -> moderationService.setContentHidden("USER", 1L, true));
        verifyNoInteractions(decisionRepository, commentRepository, discussionRepository,
                discussionCommentRepository);
    }
}
