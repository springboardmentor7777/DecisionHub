
package com.decisionhub.service;

import com.decisionhub.dto.VoteRequest;
import com.decisionhub.dto.VoteResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VoteResultsTest {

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
    private final UUID userId = UUID.randomUUID();
    private final UUID otherUserId = UUID.randomUUID();
    private final UUID javaId = UUID.randomUUID();
    private final UUID pythonId = UUID.randomUUID();

    private Decision createDecision(String pollType) {
        return Decision.builder()
                .id(decisionId)
                .title("Best Programming Language")
                .visibility("PUBLIC")
                .status("OPEN")
                .pollType(pollType)
                .createdBy(userId)
                .build();
    }

    private Option createOption(
            UUID id, String name, Decision decision) {

        return Option.builder()
                .id(id)
                .optionText(name)
                .decision(decision)
                .build();
    }

    private Vote createVote(
            Decision decision,
            Option option,
            UUID voterId,
            Integer rating) {

        return Vote.builder()
                .decision(decision)
                .option(option)
                .userId(voterId)
                .rating(rating)
                .build();
    }

    private void mockResults(
            Decision decision,
            List<Option> options,
            List<Vote> allVotes,
            List<Vote> userVotes,
            long participants) {

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(optionRepository.findByDecision_Id(decisionId))
                .thenReturn(options);

        when(ballotRepository.countByDecision_Id(decisionId))
                .thenReturn(participants);

        when(voteRepository.findAllByDecision_Id(decisionId))
                .thenReturn(allVotes);

        // The service picks the user's votes out of all votes.
        assertThat(allVotes.stream()
                .filter(vote -> userId.equals(vote.getUserId())))
                .containsExactlyElementsOf(userVotes);
    }

    private VoteResponse.OptionResult findResult(
            VoteResponse response, UUID optionId) {

        return response.results()
                .stream()
                .filter(result ->
                        result.optionId().equals(optionId))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void singleChoice_shouldCalculatePercentages() {

        Decision decision =
                createDecision("SINGLE_CHOICE");

        Option java =
                createOption(javaId, "Java", decision);

        Option python =
                createOption(pythonId, "Python", decision);

        Vote first = createVote(
                decision, java, userId, null);

        Vote second = createVote(
                decision, java, otherUserId, null);

        Vote third = createVote(
                decision, python, UUID.randomUUID(), null);

        mockResults(
                decision,
                List.of(java, python),
                List.of(first, second, third),
                List.of(first),
                3L
        );

        VoteResponse response =
                voteService.getResults(decisionId, userId);

        assertThat(response.totalVotes()).isEqualTo(3);
        assertThat(response.hasVoted()).isTrue();

        assertThat(response.selectedOptionId())
                .isEqualTo(javaId);

        assertThat(findResult(response, javaId).voteCount())
                .isEqualTo(2);

        assertThat(findResult(response, javaId).percentage())
                .isEqualTo(66.67);

        assertThat(findResult(response, pythonId).percentage())
                .isEqualTo(33.33);
    }

    @Test
    void multipleChoice_shouldCountParticipantsNotSelections() {

        Decision decision =
                createDecision("MULTIPLE_CHOICE");

        Option java =
                createOption(javaId, "Java", decision);

        Option python =
                createOption(pythonId, "Python", decision);

        Vote first = createVote(
                decision, java, userId, null);

        Vote second = createVote(
                decision, python, userId, null);

        Vote third = createVote(
                decision, java, otherUserId, null);

        mockResults(
                decision,
                List.of(java, python),
                List.of(first, second, third),
                List.of(first, second),
                2L
        );

        VoteResponse response =
                voteService.getResults(decisionId, userId);

        assertThat(response.totalVotes()).isEqualTo(2);

        assertThat(response.selectedOptionId()).isNull();

        assertThat(response.selectedOptionIds())
                .containsExactlyInAnyOrder(javaId, pythonId);

        assertThat(findResult(response, javaId).percentage())
                .isEqualTo(100.0);

        assertThat(findResult(response, pythonId).percentage())
                .isEqualTo(50.0);
    }

    @Test
    void ratingBased_shouldCalculateAverageRatings() {

        Decision decision =
                createDecision("RATING_BASED");

        Option java =
                createOption(javaId, "Java", decision);

        Option python =
                createOption(pythonId, "Python", decision);

        Vote first = createVote(
                decision, java, userId, 5);

        Vote second = createVote(
                decision, java, otherUserId, 3);

        Vote third = createVote(
                decision, python, userId, 4);

        Vote fourth = createVote(
                decision, python, otherUserId, 2);

        mockResults(
                decision,
                List.of(java, python),
                List.of(first, second, third, fourth),
                List.of(first, third),
                2L
        );

        VoteResponse response =
                voteService.getResults(decisionId, userId);

        assertThat(response.totalVotes()).isEqualTo(2);

        assertThat(findResult(response, javaId).averageRating())
                .isEqualTo(4.0);

        assertThat(findResult(response, javaId).percentage())
                .isEqualTo(80.0);

        assertThat(findResult(response, pythonId).averageRating())
                .isEqualTo(3.0);

        assertThat(findResult(response, pythonId).percentage())
                .isEqualTo(60.0);

        assertThat(response.selectedRatings())
                .containsEntry(javaId, 5)
                .containsEntry(pythonId, 4);
    }

    @Test
    void getResults_shouldHandleZeroVotes() {

        Decision decision =
                createDecision("SINGLE_CHOICE");

        Option java =
                createOption(javaId, "Java", decision);

        Option python =
                createOption(pythonId, "Python", decision);

        mockResults(
                decision,
                List.of(java, python),
                List.of(),
                List.of(),
                0L
        );

        VoteResponse response =
                voteService.getResults(decisionId, userId);

        assertThat(response.totalVotes()).isZero();
        assertThat(response.hasVoted()).isFalse();
        assertThat(response.selectedOptionIds()).isEmpty();

        assertThat(response.results())
                .allSatisfy(result -> {
                    assertThat(result.voteCount()).isZero();
                    assertThat(result.percentage()).isZero();
                });
    }

    @Test
    void anonymousVoting_shouldNotReturnOtherUserSelections() {

        Decision decision =
                createDecision("SINGLE_CHOICE");

        decision.setAnonymous(true);

        Option java =
                createOption(javaId, "Java", decision);

        Option python =
                createOption(pythonId, "Python", decision);

        Vote otherVote = createVote(
                decision, java, otherUserId, null);

        mockResults(
                decision,
                List.of(java, python),
                List.of(otherVote),
                List.of(),
                1L
        );

        VoteResponse response =
                voteService.getResults(decisionId, userId);

        assertThat(response.anonymous()).isTrue();
        assertThat(response.hasVoted()).isFalse();
        assertThat(response.selectedOptionId()).isNull();
        assertThat(response.selectedOptionIds()).isEmpty();
        assertThat(response.selectedRatings()).isEmpty();

        assertThat(response.totalVotes()).isEqualTo(1);
    }

    @Test
    void ratingBased_shouldRejectInvalidRating() {

        Decision decision =
                createDecision("RATING_BASED");

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        VoteRequest request = new VoteRequest(
                decisionId,
                null,
                null,
                Map.of(javaId, 6)
        );

        assertThatThrownBy(() ->
                voteService.castVote(request, userId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(400);
                });

        verify(ballotRepository, never())
                .saveAndFlush(any(Ballot.class));

        verify(voteRepository, never())
                .saveAllAndFlush(anyList());
    }
}
