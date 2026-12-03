
package com.decisionhub.service;

import com.decisionhub.entity.Ballot;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.entity.Vote;
import com.decisionhub.repository.BallotRepository;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import com.decisionhub.repository.VoteRepository;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoteServiceTest {

    @Mock
    private VoteRepository voteRepository;

    @Mock
    private DecisionRepository decisionRepository;

    @Mock
    private OptionRepository optionRepository;

    @Mock
    private BallotRepository ballotRepository;

    @InjectMocks
    private VoteService voteService;

    private final UUID decisionId = UUID.randomUUID();
    private final UUID optionId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();

    private Decision createPublicDecision() {
        return Decision.builder()
                .id(decisionId)
                .title("Best Programming Language")
                .visibility("PUBLIC")
                .pollType("SINGLE_CHOICE")
                .status("OPEN")
                .createdBy(userId)
                .build();
    }

    @Test
    void castVote_shouldThrowException_whenUserVotesTwice() {

        Decision decision = createPublicDecision();

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(ballotRepository.existsByDecision_IdAndUserId(
                decisionId, userId))
                .thenReturn(true);

        assertThatThrownBy(() ->
                voteService.castVote(decisionId, optionId, userId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(409);
                });

        verify(ballotRepository, never())
                .saveAndFlush(any(Ballot.class));

        verify(voteRepository, never())
                .saveAllAndFlush(anyList());
    }

    @Test
    void castVote_shouldSaveVote_whenUserHasNotVoted() {

        Decision decision = createPublicDecision();

        Option option = Option.builder()
                .id(optionId)
                .decision(decision)
                .optionText("Java")
                .build();

        UUID ballotId = UUID.randomUUID();

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(ballotRepository.existsByDecision_IdAndUserId(
                decisionId, userId))
                .thenReturn(false);

        when(voteRepository.existsByDecisionIdAndUserId(
                decisionId, userId))
                .thenReturn(false);

        when(optionRepository.findByDecision_Id(decisionId))
                .thenReturn(List.of(option));

        when(ballotRepository.saveAndFlush(any(Ballot.class)))
                .thenAnswer(invocation -> {
                    Ballot ballot = invocation.getArgument(0);
                    ballot.setId(ballotId);
                    return ballot;
                });

        when(voteRepository.saveAllAndFlush(anyList()))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Vote savedVote =
                voteService.castVote(decisionId, optionId, userId);

        assertThat(savedVote).isNotNull();

        assertThat(savedVote.getDecision().getId())
                .isEqualTo(decisionId);

        assertThat(savedVote.getOption().getId())
                .isEqualTo(optionId);

        assertThat(savedVote.getUserId())
                .isEqualTo(userId);

        assertThat(savedVote.getBallotId())
                .isEqualTo(ballotId);

        verify(ballotRepository, times(1))
                .saveAndFlush(any(Ballot.class));

        verify(voteRepository, times(1))
                .saveAllAndFlush(anyList());
    }

    @Test
    void castVote_shouldRejectUnauthorizedPrivateDecision() {

        Decision decision = Decision.builder()
                .id(decisionId)
                .title("Private Decision")
                .visibility("PRIVATE")
                .pollType("SINGLE_CHOICE")
                .status("OPEN")
                .createdBy(UUID.randomUUID())
                .build();

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        assertThatThrownBy(() ->
                voteService.castVote(decisionId, optionId, userId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(403);
                });

        verify(ballotRepository, never())
                .saveAndFlush(any(Ballot.class));

        verify(voteRepository, never())
                .saveAllAndFlush(anyList());
    }
}
