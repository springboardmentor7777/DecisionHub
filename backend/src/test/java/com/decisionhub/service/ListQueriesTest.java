package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ListQueriesTest {

    private final DecisionRepository decisions = mock(DecisionRepository.class);
    private final OptionRepository options = mock(OptionRepository.class);
    private final VoteRepository votes = mock(VoteRepository.class);
    private final UUID user = UUID.randomUUID();

    private Decision decision(String title, String pollType) {
        return Decision.builder().id(UUID.randomUUID()).title(title).pollType(pollType)
                .createdBy(user).status("OPEN").build();
    }

    private Option option(Decision decision, String text) {
        return Option.builder().id(UUID.randomUUID()).decision(decision).optionText(text).build();
    }

    @Test
    void listLoadsAllOptionsInOneQueryAndKeepsThemWithTheirDecision() {
        Decision first = decision("First", "SINGLE_CHOICE");
        Decision second = decision("Second", "SINGLE_CHOICE");
        when(decisions.findReadable(user)).thenReturn(List.of(first, second));
        when(options.findByDecision_IdIn(List.of(first.getId(), second.getId())))
                .thenReturn(List.of(option(second, "C"), option(first, "A"), option(first, "B")));

        var result = new DecisionService(decisions, options, mock(Inbox.class)).getDecisions(user);

        assertEquals(List.of("A", "B"), result.get(0).options().stream().map(o -> o.optionText()).toList());
        assertEquals(List.of("C"), result.get(1).options().stream().map(o -> o.optionText()).toList());
        verify(options, never()).findByDecision_Id(any());
    }

    @Test
    void myBallotsGroupsVotesByDecision() {
        Decision single = decision("Single", "SINGLE_CHOICE");
        Decision rating = decision("Rating", "RATING_BASED");
        Option a = option(single, "A"), x = option(rating, "X"), y = option(rating, "Y");
        when(votes.findAllWithDecisionByUserId(user)).thenReturn(List.of(
                Vote.builder().decision(single).option(a).build(),
                Vote.builder().decision(rating).option(x).rating(5).build(),
                Vote.builder().decision(rating).option(y).rating(2).build()));

        var result = new VoteService(votes, decisions, options, mock(BallotRepository.class)).getMyBallots(user);

        assertEquals(2, result.size());
        var one = result.stream().filter(b -> b.decisionId().equals(single.getId())).findFirst().orElseThrow();
        assertEquals(a.getId(), one.selectedOptionId());
        var rated = result.stream().filter(b -> b.decisionId().equals(rating.getId())).findFirst().orElseThrow();
        assertNull(rated.selectedOptionId());
        assertEquals(java.util.Map.of(x.getId(), 5, y.getId(), 2), rated.selectedRatings());
    }
}
