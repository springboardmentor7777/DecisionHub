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
}
