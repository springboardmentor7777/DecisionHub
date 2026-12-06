package com.decisionhub.service;

import com.decisionhub.dto.CommunityAnalyticsResponse;
import com.decisionhub.dto.CommunitySummaryMetric;
import com.decisionhub.dto.DiscussionAnalyticsResponse;
import com.decisionhub.dto.PlatformAnalyticsResponse;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.DiscussionType;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import com.decisionhub.security.CommunitySecurity;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("AnalyticsService unit tests")
class AnalyticsServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private CommunityRepository communityRepository;
    @Mock private CommunityMemberRepository communityMemberRepository;
    @Mock private DecisionRepository decisionRepository;
    @Mock private VoteRepository voteRepository;
    @Mock private CommentRepository commentRepository;
    @Mock private DiscussionRepository discussionRepository;
    @Mock private DiscussionCommentRepository discussionCommentRepository;
    @Mock private ReportRepository reportRepository;
    @Mock private CommunitySecurity communitySecurity;

    @InjectMocks private AnalyticsService analyticsService;

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("getPlatformAnalytics() returns zero values and initialized trend series on empty dataset")
    void getPlatformAnalytics_emptyDataset_returnsZeros() {
        LocalDate start = LocalDate.now().minusDays(2);
        LocalDate end = LocalDate.now();

        when(userRepository.count()).thenReturn(0L);
        when(communityRepository.count()).thenReturn(0L);
        when(decisionRepository.countByIsHiddenFalse()).thenReturn(0L);
        when(decisionRepository.countByIsHiddenFalseAndStatus("OPEN")).thenReturn(0L);
        when(discussionRepository.countByIsHiddenFalse()).thenReturn(0L);
        when(voteRepository.count()).thenReturn(0L);
        when(commentRepository.countByIsHiddenFalse()).thenReturn(0L);
        when(discussionCommentRepository.countAllVisible()).thenReturn(0L);
        when(reportRepository.countByStatusIgnoreCase("PENDING")).thenReturn(0L);
        when(userRepository.countUsersGroupedByRole()).thenReturn(Collections.emptyList());
        when(discussionRepository.countAllVisibleByType()).thenReturn(Collections.emptyList());
        when(discussionRepository.summarizeAllVisible()).thenReturn(new Object[]{0L, null, null, null});
        when(discussionCommentRepository.summarizeAllVisible()).thenReturn(new Object[]{0L, null, null, null});

        PlatformAnalyticsResponse res = analyticsService.getPlatformAnalytics(start, end, null);

        assertEquals(0L, res.getTotalUsers());
        assertEquals(0L, res.getActiveUsers());
        assertEquals(0L, res.getTotalDecisions());
        assertEquals(0L, res.getTotalVotes());
        assertEquals(3, res.getUserRegistrationTrends().size());
        assertEquals(3, res.getEngagementTrends().size());
        assertEquals(0L, res.getDiscussionAnalytics().getCountByType().get("DISCUSSION"));
        assertEquals(0L, res.getDiscussionAnalytics().getCountByType().get("SUGGESTION"));
        assertEquals(0L, res.getDiscussionAnalytics().getCountByType().get("ADVICE"));
        assertEquals(0.0, res.getDiscussionAnalytics().getAverageRepliesPerDiscussion());
    }

    @Test
    @DisplayName("getPlatformAnalytics() rejects inverted date range with IllegalArgumentException")
    void getPlatformAnalytics_invalidDateRange_throws() {
        LocalDate start = LocalDate.now();
        LocalDate end = LocalDate.now().minusDays(1);

        assertThrows(IllegalArgumentException.class,
                () -> analyticsService.getPlatformAnalytics(start, end, null));
    }

    @Test
    @DisplayName("getPlatformCommunityMetrics() aggregates batched counts into paginated summaries")
    void getPlatformCommunityMetrics_paginatedAggregation() {
        Community c = new Community();
        c.setCommunityId(5L);
        c.setCommunityName("Design Hub");

        PageRequest pageable = PageRequest.of(0, 10);
        when(communityRepository.findAll(pageable)).thenReturn(new PageImpl<>(List.of(c), pageable, 1));
        when(communityMemberRepository.countMembershipsByCommunityIds(List.of(5L))).thenReturn(List.of(
                new Object[]{5L, MembershipStatus.APPROVED, 8L},
                new Object[]{5L, MembershipStatus.PENDING, 2L}
        ));
        when(decisionRepository.countDecisionsByCommunityIds(List.of(5L)))
                .thenReturn(Collections.singletonList(new Object[]{5L, 4L}));
        when(discussionRepository.countDiscussionsByCommunityIds(List.of(5L)))
                .thenReturn(Collections.singletonList(new Object[]{5L, 3L}));
        when(voteRepository.countVotesByCommunityIds(List.of(5L)))
                .thenReturn(Collections.singletonList(new Object[]{5L, 25L}));

        Page<CommunitySummaryMetric> page = analyticsService.getPlatformCommunityMetrics(pageable);

        assertEquals(1, page.getTotalElements());
        CommunitySummaryMetric metric = page.getContent().get(0);
        assertEquals(8L, metric.getMemberCount());
        assertEquals(2L, metric.getPendingJoinRequests());
        assertEquals(4L, metric.getDecisionCount());
        assertEquals(3L, metric.getDiscussionCount());
        assertEquals(25L, metric.getVoteCount());
    }

    @Test
    @DisplayName("getCommunityAnalytics() enforces community moderation scope and combines comment metrics")
    void getCommunityAnalytics_authorizedModerator_computesMetrics() {
        Community c = new Community();
        c.setCommunityId(7L);
        c.setCommunityName("Backend Guild");

        when(communityRepository.findById(7L)).thenReturn(Optional.of(c));
        doNothing().when(communitySecurity).requireModeratorOrAdmin(7L);
        when(communityMemberRepository.countByCommunity_CommunityIdAndStatus(7L, MembershipStatus.APPROVED)).thenReturn(12L);
        when(communityMemberRepository.countByCommunity_CommunityIdAndStatus(7L, MembershipStatus.PENDING)).thenReturn(3L);
        when(communityMemberRepository.countByCommunity_CommunityIdAndRoleAndStatus(
                7L, CommunityRole.MODERATOR, MembershipStatus.APPROVED)).thenReturn(2L);
        when(decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalse(7L)).thenReturn(5L);
        when(decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalseAndStatus(7L, "OPEN")).thenReturn(4L);
        when(discussionRepository.countCommunityVisibleByType(7L)).thenReturn(List.of(
                new Object[]{DiscussionType.DISCUSSION, 2L},
                new Object[]{DiscussionType.SUGGESTION, 1L}
        ));
        when(discussionRepository.summarizeCommunityVisible(7L)).thenReturn(new Object[]{3L, 1L, 1L, 0L});
        when(discussionCommentRepository.summarizeCommunityVisible(7L)).thenReturn(new Object[]{6L, 2L, 3L, 1L});
        when(commentRepository.countVisibleByCommunityId(7L)).thenReturn(4L);
        when(voteRepository.countByCommunityId(7L)).thenReturn(19L);
        when(reportRepository.countByCommunity_CommunityIdAndStatusIgnoreCase(7L, "PENDING")).thenReturn(1L);

        CommunityAnalyticsResponse res = analyticsService.getCommunityAnalytics(7L, null, null, 7);

        assertEquals(12L, res.getMemberCount());
        assertEquals(3L, res.getPendingJoinRequests());
        assertEquals(2L, res.getModeratorCount());
        assertEquals(5L, res.getDecisionCount());
        assertEquals(3L, res.getDiscussionCount());
        assertEquals(10L, res.getCommentCount()); // 4 decision + 6 discussion comments
        assertEquals(19L, res.getVoteCount());
        assertEquals(7, res.getEngagementTrends().size());
        assertEquals(2.0, res.getDiscussionAnalytics().getAverageRepliesPerDiscussion());
    }

    @Test
    @DisplayName("getCommunityAnalytics() throws AccessDeniedException when cross-community moderator denied")
    void getCommunityAnalytics_crossCommunityForbidden() {
        Community c = new Community();
        c.setCommunityId(9L);
        when(communityRepository.findById(9L)).thenReturn(Optional.of(c));
        doThrow(new AccessDeniedException("Forbidden")).when(communitySecurity).requireModeratorOrAdmin(9L);

        assertThrows(AccessDeniedException.class,
                () -> analyticsService.getCommunityAnalytics(9L, null, null, 7));
    }

    @Test
    @DisplayName("getDiscussionAnalytics() enforces private community membership access")
    void getDiscussionAnalytics_privateCommunityDenied_throws403() {
        Community c = new Community();
        c.setCommunityId(4L);
        c.setRequiresApproval(true);
        when(communityRepository.findById(4L)).thenReturn(Optional.of(c));
        doThrow(new AccessDeniedException("Private community"))
                .when(communitySecurity).requireCommunityMemberAccess(c);

        assertThrows(AccessDeniedException.class,
                () -> analyticsService.getDiscussionAnalytics(4L, null, null, null));
    }

    @Test
    @DisplayName("getDiscussionAnalytics() uses standalone scope when USER has no community access")
    void getDiscussionAnalytics_userNoCommunities_usesStandaloneQuery() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        "user@test.com", "pw", List.of(new SimpleGrantedAuthority("ROLE_USER"))));

        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communityRepository.findPublicOrCreatedCommunityIds("user@test.com")).thenReturn(Collections.emptyList());
        when(communityMemberRepository.findCommunityIdsByUserEmailAndStatus("user@test.com", MembershipStatus.APPROVED))
                .thenReturn(Collections.emptyList());
        when(discussionRepository.countStandaloneVisibleByType())
                .thenReturn(Collections.singletonList(new Object[]{DiscussionType.ADVICE, 2L}));
        when(discussionRepository.summarizeStandaloneVisible())
                .thenReturn(new Object[]{2L, 1L, 2L, 0L});
        when(discussionCommentRepository.summarizeStandaloneVisible())
                .thenReturn(new Object[]{5L, 1L, 2L, 1L});

        DiscussionAnalyticsResponse res = analyticsService.getDiscussionAnalytics(null, null, null, null);

        assertEquals(2L, res.getTotalDiscussions());
        assertEquals(2L, res.getCountByType().get("ADVICE"));
        assertEquals(5L, res.getTotalReplies());
        assertEquals(2.5, res.getAverageRepliesPerDiscussion());
    }

    @Test
    @DisplayName("getCommunityAnalytics() throws ResourceNotFoundException when community missing")
    void getCommunityAnalytics_missingCommunity_throws404() {
        when(communityRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> analyticsService.getCommunityAnalytics(999L, null, null, null));
    }
}
