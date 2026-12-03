
package com.decisionhub.service;

import com.decisionhub.dto.ComparisonRequest;
import com.decisionhub.dto.ComparisonResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ComparisonServiceTest {

    @Mock
    private DecisionRepository decisionRepository;

    @Mock
    private OptionRepository optionRepository;

    @Mock
    private ComparisonFactorRepository factorRepository;

    @Mock
    private OptionScoreRepository scoreRepository;

    @Mock
    private ProsConsRepository prosConsRepository;

    @InjectMocks
    private ComparisonService comparisonService;

    private final UUID decisionId = UUID.randomUUID();
    private final UUID userId = UUID.randomUUID();
    private final UUID javaId = UUID.randomUUID();
    private final UUID pythonId = UUID.randomUUID();

    private Decision createDecision() {
        return Decision.builder()
                .id(decisionId)
                .title("Best Programming Language")
                .visibility("PUBLIC")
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

    private ComparisonFactor createFactor(
            String name, Decision decision) {

        return ComparisonFactor.builder()
                .id(UUID.randomUUID())
                .decision(decision)
                .name(name)
                .weight(BigDecimal.ONE)
                .build();
    }

    private OptionScore createScore(
            Option option,
            ComparisonFactor factor,
            int rating) {

        return OptionScore.builder()
                .id(UUID.randomUUID())
                .option(option)
                .factor(factor)
                .score(rating)
                .build();
    }

    private void mockComparison(
            int javaCost,
            int javaPerformance,
            int pythonCost,
            int pythonPerformance) {

        Decision decision = createDecision();

        Option java = createOption(
                javaId, "Java", decision);

        Option python = createOption(
                pythonId, "Python", decision);

        ComparisonFactor cost =
                createFactor("Cost", decision);

        ComparisonFactor performance =
                createFactor("Performance", decision);

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(optionRepository.findByDecision_Id(decisionId))
                .thenReturn(List.of(java, python));

        when(factorRepository.findByDecision_Id(decisionId))
                .thenReturn(List.of(cost, performance));

        when(scoreRepository.findByOption_Id(javaId))
                .thenReturn(List.of(
                        createScore(java, cost, javaCost),
                        createScore(java, performance,
                                javaPerformance)
                ));

        when(scoreRepository.findByOption_Id(pythonId))
                .thenReturn(List.of(
                        createScore(python, cost, pythonCost),
                        createScore(python, performance,
                                pythonPerformance)
                ));
    }

    @Test
    void getComparison_shouldCalculateScoresAndRankings() {

        mockComparison(4, 4, 5, 5);

        ComparisonResponse response =
                comparisonService.getComparison(
                        decisionId, userId);

        assertThat(response.rankings()).hasSize(2);

        var first = response.rankings().get(0);
        var second = response.rankings().get(1);

        assertThat(first.optionId()).isEqualTo(pythonId);
        assertThat(first.totalScore()).isEqualTo(10);
        assertThat(first.maxScore()).isEqualTo(10);
        assertThat(first.percentage()).isEqualTo(100.0);
        assertThat(first.rank()).isEqualTo(1);

        assertThat(second.optionId()).isEqualTo(javaId);
        assertThat(second.totalScore()).isEqualTo(8);
        assertThat(second.percentage()).isEqualTo(80.0);
        assertThat(second.rank()).isEqualTo(2);
    }

    @Test
    void getComparison_shouldAssignSameRankForTie() {

        mockComparison(4, 5, 5, 4);

        ComparisonResponse response =
                comparisonService.getComparison(
                        decisionId, userId);

        assertThat(response.rankings()).hasSize(2);

        assertThat(response.rankings())
                .allSatisfy(ranking -> {
                    assertThat(ranking.totalScore())
                            .isEqualTo(9);

                    assertThat(ranking.percentage())
                            .isEqualTo(90.0);

                    assertThat(ranking.rank())
                            .isEqualTo(1);
                });
    }

    @Test
    void getComparison_shouldReturnEmptyRankingsWithoutScores() {

        Decision decision = createDecision();

        Option java = createOption(
                javaId, "Java", decision);

        Option python = createOption(
                pythonId, "Python", decision);

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(optionRepository.findByDecision_Id(decisionId))
                .thenReturn(List.of(java, python));

        ComparisonResponse response =
                comparisonService.getComparison(
                        decisionId, userId);

        assertThat(response.criteria()).hasSize(8);
        assertThat(response.evaluations()).hasSize(2);
        assertThat(response.rankings()).isEmpty();
        assertThat(response.canEdit()).isTrue();
    }

    @Test
    void getComparison_shouldRejectUnauthorizedPrivateAccess() {

        Decision decision = createDecision();
        decision.setVisibility("PRIVATE");

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        assertThatThrownBy(() ->
                comparisonService.getComparison(
                        decisionId, UUID.randomUUID()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(403);
                });

        verifyNoInteractions(scoreRepository);
    }

    @Test
    void saveComparison_shouldRejectNonOwner() {

        Decision decision = createDecision();

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        ComparisonRequest request =
                new ComparisonRequest(
                        List.of("Cost"),
                        List.of(
                                new ComparisonRequest.OptionEvaluation(
                                        javaId,
                                        Map.of("Cost", 4),
                                        "",
                                        ""
                                ),
                                new ComparisonRequest.OptionEvaluation(
                                        pythonId,
                                        Map.of("Cost", 5),
                                        "",
                                        ""
                                )
                        )
                );

        assertThatThrownBy(() ->
                comparisonService.saveComparison(
                        decisionId,
                        request,
                        UUID.randomUUID()))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(403);
                });

        verifyNoInteractions(
                factorRepository,
                scoreRepository,
                prosConsRepository
        );
    }

    @Test
    void saveComparison_shouldRejectInvalidRating() {

        Decision decision = createDecision();

        Option java = createOption(
                javaId, "Java", decision);

        Option python = createOption(
                pythonId, "Python", decision);

        when(decisionRepository.findById(decisionId))
                .thenReturn(Optional.of(decision));

        when(optionRepository.findByDecision_Id(decisionId))
                .thenReturn(List.of(java, python));

        ComparisonRequest request =
                new ComparisonRequest(
                        List.of("Cost"),
                        List.of(
                                new ComparisonRequest.OptionEvaluation(
                                        javaId,
                                        Map.of("Cost", 6),
                                        "",
                                        ""
                                ),
                                new ComparisonRequest.OptionEvaluation(
                                        pythonId,
                                        Map.of("Cost", 4),
                                        "",
                                        ""
                                )
                        )
                );

        assertThatThrownBy(() ->
                comparisonService.saveComparison(
                        decisionId, request, userId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException exception =
                            (ResponseStatusException) error;

                    assertThat(exception.getStatusCode().value())
                            .isEqualTo(400);
                });

        verifyNoInteractions(
                factorRepository,
                scoreRepository,
                prosConsRepository
        );
    }
}
