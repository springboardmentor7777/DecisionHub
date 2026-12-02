package com.decisionhub.service;

import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.entity.Vote;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import com.decisionhub.repository.VoteRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoteServiceTest {

    @Mock private VoteRepository voteRepository;
    @Mock private DecisionRepository decisionRepository;
    @Mock private OptionRepository optionRepository;

    @InjectMocks
    private VoteService voteService;

    private final UUID decisionId = UUID.randomUUID();
    private final UUID optionId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();

    @Test
    void castVote_shouldThrowException_whenUserVotesTwice() {
        // Arrange: Simulate that the user has already voted
        when(voteRepository.existsByDecisionIdAndUserId(decisionId, userId)).thenReturn(true);

        // Act & Assert: The service should throw an exception immediately
        assertThatThrownBy(() -> voteService.castVote(decisionId, optionId, userId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already voted");

        // Verify that we NEVER tried to save the vote
        verify(voteRepository, never()).save(any(Vote.class));
    }

    @Test
    void castVote_shouldSaveVote_whenUserHasNotVoted() {
        // Arrange: Simulate a valid vote scenario
        Decision decision = Decision.builder().id(decisionId).build();
        Option option = Option.builder().id(optionId).decision(decision).build();

        when(voteRepository.existsByDecisionIdAndUserId(decisionId, userId)).thenReturn(false);
        when(decisionRepository.findById(decisionId)).thenReturn(java.util.Optional.of(decision));
        when(optionRepository.findById(optionId)).thenReturn(java.util.Optional.of(option));
        when(voteRepository.save(any(Vote.class))).thenAnswer(i -> i.getArgument(0));

        // Act
        voteService.castVote(decisionId, optionId, userId);

        // Assert: Verify the save method was called exactly once
        verify(voteRepository, times(1)).save(any(Vote.class));
    }
}