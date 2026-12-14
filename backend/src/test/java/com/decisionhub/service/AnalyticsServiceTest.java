
package com.decisionhub.service;

import com.decisionhub.dto.AnalyticsDtos.AnalyticsSummary;
import com.decisionhub.dto.AnalyticsDtos.DecisionTrend;
import com.decisionhub.repository.CommunityMembershipRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.DecisionBoardRepository;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.PollRepository;
import com.decisionhub.repository.PollVoteRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.YearMonth;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AnalyticsServiceTest {

    private DecisionBoardRepository boardRepository;
    private PollRepository pollRepository;
    private PollVoteRepository voteRepository;
    private DiscussionCommentRepository commentRepository;
    private CommunityRepository communityRepository;
    private CommunityMembershipRepository membershipRepository;

    private AnalyticsService service;

    @BeforeEach
    void setUp() {
        boardRepository = mock(DecisionBoardRepository.class);
        pollRepository = mock(PollRepository.class);
        voteRepository = mock(PollVoteRepository.class);
        commentRepository = mock(DiscussionCommentRepository.class);
        communityRepository = mock(CommunityRepository.class);
        membershipRepository = mock(CommunityMembershipRepository.class);

        service = new AnalyticsService(
                boardRepository,
                pollRepository,
                voteRepository,
                commentRepository,
                communityRepository,
                membershipRepository
        );
    }

    @Test
    void returnsCompleteAnalyticsSummary() {
        String email = "user@example.com";

        when(boardRepository.countByCreatedBy_Email(email)).thenReturn(10L);
        when(boardRepository.countByCreatedBy_EmailAndStatusIgnoreCase(email, "ACTIVE"))
                .thenReturn(7L);

        when(pollRepository.countByCreatedBy_Email(email)).thenReturn(8L);
        when(pollRepository.countByCreatedBy_EmailAndActiveTrue(email))
                .thenReturn(5L);

        when(voteRepository.countByPollCreatorEmail(email)).thenReturn(25L);
        when(commentRepository.countByDecision_CreatedBy_Email(email))
                .thenReturn(15L);

        when(communityRepository.countByCreatedBy_Email(email)).thenReturn(3L);
        when(membershipRepository.countByUser_Email(email)).thenReturn(6L);

        AnalyticsSummary result = service.summary(email);

        assertEquals(10L, result.decisionBoards());
        assertEquals(7L, result.activeDecisionBoards());
        assertEquals(8L, result.polls());
        assertEquals(5L, result.activePolls());
        assertEquals(25L, result.votesReceived());
        assertEquals(15L, result.discussionComments());
        assertEquals(3L, result.communitiesOwned());
        assertEquals(6L, result.communitiesJoined());

        verify(boardRepository).countByCreatedBy_Email(email);
        verify(pollRepository).countByCreatedBy_Email(email);
        verify(voteRepository).countByPollCreatorEmail(email);
        verify(commentRepository).countByDecision_CreatedBy_Email(email);
        verify(communityRepository).countByCreatedBy_Email(email);
        verify(membershipRepository).countByUser_Email(email);
    }

    @Test
    void returnsZeroCountsWhenUserHasNoActivity() {
        String email = "newuser@example.com";

        AnalyticsSummary result = service.summary(email);

        assertEquals(0L, result.decisionBoards());
        assertEquals(0L, result.activeDecisionBoards());
        assertEquals(0L, result.polls());
        assertEquals(0L, result.activePolls());
        assertEquals(0L, result.votesReceived());
        assertEquals(0L, result.discussionComments());
        assertEquals(0L, result.communitiesOwned());
        assertEquals(0L, result.communitiesJoined());
    }

    @Test
    void convertsMonthlyDecisionRowsIntoTrends() {
        String email = "user@example.com";

        List<Object[]> rows = List.of(
                new Object[]{"2026-01", 5L},
                new Object[]{"2026-02", 8L},
                new Object[]{"2026-03", 3L}
        );

        when(boardRepository.findMonthlyDecisionTrends(email))
                .thenReturn(rows);

        List<DecisionTrend> result =
                service.monthlyDecisionTrends(email);

        assertEquals(3, result.size());

        assertEquals(YearMonth.of(2026, 1), result.get(0).month());
        assertEquals(5L, result.get(0).decisionCount());

        assertEquals(YearMonth.of(2026, 2), result.get(1).month());
        assertEquals(8L, result.get(1).decisionCount());

        assertEquals(YearMonth.of(2026, 3), result.get(2).month());
        assertEquals(3L, result.get(2).decisionCount());
    }

    @Test
    void returnsEmptyListWhenNoMonthlyTrendsExist() {
        when(boardRepository.findMonthlyDecisionTrends("user@example.com"))
                .thenReturn(List.of());

        List<DecisionTrend> result =
                service.monthlyDecisionTrends("user@example.com");

        assertTrue(result.isEmpty());
    }

    @Test
void convertsNumericTrendCountsToLong() {
    List<Object[]> rows = new java.util.ArrayList<>();
    rows.add(new Object[]{"2026-04", 12});

    when(boardRepository.findMonthlyDecisionTrends("user@example.com"))
            .thenReturn(rows);

    List<DecisionTrend> result =
            service.monthlyDecisionTrends("user@example.com");

    assertEquals(12L, result.get(0).decisionCount());
}
}
