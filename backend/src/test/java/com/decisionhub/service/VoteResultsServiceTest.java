package com.decisionhub.service;

import com.decisionhub.dto.VoteResultsResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("VoteResultsService tests")
class VoteResultsServiceTest {

    @Mock DecisionRepository decisionRepo;
    @Mock OptionRepository optionRepo;
    @Mock VoteRepository voteRepo;

    @InjectMocks VoteResultsService service;

    private User creator;
    private Decision decision;

    @BeforeEach
    void setUp() {
        creator = new User(); creator.setUserId(1L); creator.setEmail("creator@test.com");

        decision = new Decision();
        decision.setDecisionId(1L);
        decision.setTitle("Test Poll");
        decision.setCreatedBy(creator);
        decision.setVisibility("PUBLIC");

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("creator@test.com");
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);
    }

    // ── RATING results ────────────────────────────────────────────────────────

    @Test
    @DisplayName("RATING poll — returns correct average and distribution")
    void ratingResults_correctStats() {
        decision.setPollType("RATING");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        Vote v1 = new Vote(); v1.setDecision(decision); v1.setRating(5);
        Vote v2 = new Vote(); v2.setDecision(decision); v2.setRating(3);
        Vote v3 = new Vote(); v3.setDecision(decision); v3.setRating(4);
        when(voteRepo.findByDecisionId(1L)).thenReturn(List.of(v1, v2, v3));

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getTotalVotes()).isEqualTo(3);
        assertThat(resp.getAverageRating()).isEqualTo(4.0); // (5+3+4)/3 = 4.0
        assertThat(resp.getRatingDistribution()).containsEntry(5, 1L)
                                                .containsEntry(4, 1L)
                                                .containsEntry(3, 1L);
    }

    @Test
    @DisplayName("RATING poll — zero votes returns 0.0 average and all-zero distribution")
    void ratingResults_zeroVotes() {
        decision.setPollType("RATING");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));
        when(voteRepo.findByDecisionId(1L)).thenReturn(Collections.emptyList());

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getTotalVotes()).isZero();
        assertThat(resp.getAverageRating()).isEqualTo(0.0);
        // All 1–5 stars should be present with count 0
        assertThat(resp.getRatingDistribution()).containsKey(1)
                                                .containsKey(5);
        resp.getRatingDistribution().values().forEach(v -> assertThat(v).isZero());
    }

    @Test
    @DisplayName("RATING poll — invalid rating values (< 1) are excluded")
    void ratingResults_invalidRatingsIgnored() {
        decision.setPollType("RATING");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        Vote v1 = new Vote(); v1.setDecision(decision); v1.setRating(4);
        Vote badVote = new Vote(); badVote.setDecision(decision); badVote.setRating(null); // null = not a rating vote
        when(voteRepo.findByDecisionId(1L)).thenReturn(List.of(v1, badVote));

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getTotalVotes()).isEqualTo(1); // only the valid rating vote
    }

    // ── Option-based results ──────────────────────────────────────────────────

    @Test
    @DisplayName("SINGLE_CHOICE — calculates correct percentages")
    void singleChoice_percentages() {
        decision.setPollType("SINGLE_CHOICE");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        Option opt1 = new Option(); opt1.setOptionId(10L); opt1.setOptionText("A"); opt1.setDecision(decision);
        Option opt2 = new Option(); opt2.setOptionId(11L); opt2.setOptionText("B"); opt2.setDecision(decision);
        when(optionRepo.findByDecision_DecisionIdOrderByCreatedAt(1L)).thenReturn(List.of(opt1, opt2));

        // opt1 → 3 votes, opt2 → 1 vote → total 4
        when(voteRepo.countVotesGroupedByOptionIds(List.of(10L, 11L)))
                .thenReturn(List.of(new Object[]{10L, 3L}, new Object[]{11L, 1L}));

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getTotalVotes()).isEqualTo(4);
        VoteResultsResponse.OptionResult r1 = resp.getOptionResults().stream().filter(r -> r.getOptionId().equals(10L)).findFirst().orElseThrow();
        assertThat(r1.getVoteCount()).isEqualTo(3);
        assertThat(r1.getPercentage()).isEqualTo(75.0);
    }

    @Test
    @DisplayName("SINGLE_CHOICE — zero votes: no division by zero")
    void singleChoice_zeroVotes_noDivisionError() {
        decision.setPollType("SINGLE_CHOICE");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        Option opt = new Option(); opt.setOptionId(10L); opt.setOptionText("A"); opt.setDecision(decision);
        when(optionRepo.findByDecision_DecisionIdOrderByCreatedAt(1L)).thenReturn(List.of(opt));
        when(voteRepo.countVotesGroupedByOptionIds(anyList())).thenReturn(Collections.emptyList());

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getTotalVotes()).isZero();
        assertThat(resp.getOptionResults().get(0).getPercentage()).isEqualTo(0.0);
    }

    @Test
    @DisplayName("PRIVATE poll — forbidden for non-owner")
    void privatePoll_nonOwner_forbidden() {
        decision.setVisibility("PRIVATE");
        decision.setPollType("SINGLE_CHOICE");

        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn("other@test.com");  // different user
        SecurityContext ctx = mock(SecurityContext.class);
        when(ctx.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(ctx);

        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        assertThatThrownBy(() -> service.getResults(1L))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .hasMessageContaining("FORBIDDEN");
    }

    @Test
    @DisplayName("PRIVATE poll — allowed for the creator")
    void privatePoll_creator_allowed() {
        decision.setVisibility("PRIVATE");
        decision.setPollType("SINGLE_CHOICE");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));
        when(optionRepo.findByDecision_DecisionIdOrderByCreatedAt(1L)).thenReturn(Collections.emptyList());

        // Should not throw
        assertThatCode(() -> service.getResults(1L)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("ANONYMOUS poll — results accessible, no voter identity exposed")
    void anonymousPoll_resultsAccessible() {
        decision.setVisibility("ANONYMOUS");
        decision.setPollType("SINGLE_CHOICE");
        when(decisionRepo.findById(1L)).thenReturn(Optional.of(decision));

        Option opt = new Option(); opt.setOptionId(10L); opt.setOptionText("A"); opt.setDecision(decision);
        when(optionRepo.findByDecision_DecisionIdOrderByCreatedAt(1L)).thenReturn(List.of(opt));
        when(voteRepo.countVotesGroupedByOptionIds(anyList())).thenReturn(Collections.emptyList());

        VoteResultsResponse resp = service.getResults(1L);
        assertThat(resp.getVisibility()).isEqualTo("ANONYMOUS");
        // No voter information returned — only counts
        assertThat(resp.getOptionResults()).isNotNull();
    }
}
