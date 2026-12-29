package com.decisionhub.service;

import com.decisionhub.dto.ComparisonRequest;
import com.decisionhub.dto.ComparisonResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ComparisonService {

    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;
    private final ComparisonFactorRepository factorRepository;
    private final OptionScoreRepository scoreRepository;
    private final ProsConsRepository prosConsRepository;

    private static final List<String> DEFAULT_CRITERIA = List.of(
            "Cost", "Benefits", "Risk", "Time",
            "Convenience", "Performance",
            "Ease of Use", "Scalability"
    );

    @Transactional(readOnly = true)
    public ComparisonResponse getComparison(
            UUID decisionId, UUID userId) {

        Decision decision = findDecision(decisionId);
        checkAccess(decision, userId);

        return buildResponse(decision, userId);
    }

    @Transactional
    public ComparisonResponse saveComparison(
            UUID decisionId,
            ComparisonRequest request,
            UUID userId) {

        Decision decision = findDecision(decisionId);

        if (!userId.equals(decision.getCreatedBy())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the decision owner can edit comparisons"
            );
        }

        List<Option> options =
                optionRepository.findByDecision_Id(decisionId);

        Map<UUID, Option> optionMap = options.stream()
                .collect(Collectors.toMap(
                        Option::getId,
                        option -> option
                ));

        List<String> criteria = request.criteria()
                .stream()
                .map(String::trim)
                .toList();

        Set<String> uniqueCriteria = new HashSet<>();

        for (String criterion : criteria) {
            if (criterion.isBlank() ||
                    !uniqueCriteria.add(
                            criterion.toLowerCase(Locale.ROOT))) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Criteria must be non-empty and unique"
                );
            }
        }

        Map<String, Integer> weights = new LinkedHashMap<>();

        if (request.weights() != null &&
                !request.weights().keySet().equals(new HashSet<>(criteria))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide a weight for every criterion"
            );
        }

        for (String criterion : criteria) {
            Integer weight = request.weights() == null
                    ? 1
                    : request.weights().get(criterion);

            if (weight == null || weight < 1 || weight > 5) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Weights must be between 1 and 5"
                );
            }

            weights.put(criterion, weight);
        }

        Set<UUID> selectedIds = new HashSet<>();
        Set<String> expectedCriteria = new HashSet<>(criteria);

        for (ComparisonRequest.OptionEvaluation evaluation
                : request.evaluations()) {

            if (!optionMap.containsKey(evaluation.optionId())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Option does not belong to this decision"
                );
            }

            if (!selectedIds.add(evaluation.optionId())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Duplicate option evaluation"
                );
            }

            if (!evaluation.ratings().keySet()
                    .equals(expectedCriteria)) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Provide a rating for every criterion"
                );
            }

            for (Integer rating : evaluation.ratings().values()) {
                if (rating == null || rating < 1 || rating > 5) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Ratings must be between 1 and 5"
                    );
                }
            }
        }

        // Replace the previous comparison scores.
        scoreRepository.deleteAll(
                scoreRepository.findByOption_Decision_Id(decisionId)
        );
        scoreRepository.flush();

        // Replace the previous comparison criteria.
        factorRepository.deleteAll(
                factorRepository.findByDecision_Id(decisionId)
        );
        factorRepository.flush();

        Map<String, ComparisonFactor> factorMap =
                new LinkedHashMap<>();

        for (String criterion : criteria) {

            ComparisonFactor factor = ComparisonFactor.builder()
                    .decision(decision)
                    .name(criterion)
                    .weight(BigDecimal.valueOf(weights.get(criterion)))
                    .build();

            factor = factorRepository.save(factor);
            factorMap.put(criterion, factor);
        }

        // Replace only the decision owner's previous notes.
        prosConsRepository.deleteAll(
                prosConsRepository.findByOption_Decision_IdAndCreatedBy(
                        decisionId, userId
                )
        );

        prosConsRepository.flush();

        for (ComparisonRequest.OptionEvaluation evaluation
                : request.evaluations()) {

            Option option = optionMap.get(evaluation.optionId());

            for (String criterion : criteria) {

                OptionScore score = OptionScore.builder()
                        .option(option)
                        .factor(factorMap.get(criterion))
                        .score(evaluation.ratings().get(criterion))
                        .build();

                scoreRepository.save(score);
            }

            saveNote(option, "PRO", evaluation.pros(), userId);
            saveNote(option, "CON", evaluation.cons(), userId);
        }

        scoreRepository.flush();
        prosConsRepository.flush();

        return buildResponse(decision, userId);
    }

    private void saveNote(
            Option option,
            String type,
            String text,
            UUID userId) {

        if (text == null || text.isBlank()) {
            return;
        }

        ProsCons note = ProsCons.builder()
                .option(option)
                .type(type)
                .text(text.trim())
                .createdBy(userId)
                .createdAt(LocalDateTime.now())
                .build();

        prosConsRepository.save(note);
    }

    private ComparisonResponse buildResponse(
            Decision decision,
            UUID userId) {

        UUID decisionId = decision.getId();

        List<ComparisonFactor> factors =
                factorRepository.findByDecision_Id(decisionId);

        List<String> criteria = factors.isEmpty()
                ? DEFAULT_CRITERIA
                : factors.stream()
                .map(ComparisonFactor::getName)
                .toList();

        List<Option> options =
                optionRepository.findByDecision_Id(decisionId);

        Map<String, Integer> weights = new LinkedHashMap<>();

        for (String criterion : criteria) {
            weights.put(criterion, 1);
        }

        for (ComparisonFactor factor : factors) {
            weights.put(
                    factor.getName(),
                    factor.getWeight() == null ? 1 : factor.getWeight().intValueExact()
            );
        }

        // Load all scores and notes once instead of once per option
        Map<UUID, List<OptionScore>> scoresByOption =
                scoreRepository.findByOption_Decision_Id(decisionId)
                        .stream()
                        .collect(Collectors.groupingBy(
                                score -> score.getOption().getId()));

        Map<UUID, List<ProsCons>> notesByOption =
                prosConsRepository.findByOption_Decision_IdAndCreatedBy(
                                decisionId, decision.getCreatedBy())
                        .stream()
                        .collect(Collectors.groupingBy(
                                note -> note.getOption().getId()));

        List<ComparisonResponse.OptionEvaluation> evaluations =
                new ArrayList<>();

        for (Option option : options) {

            Map<String, Integer> ratings = new LinkedHashMap<>();

            for (OptionScore score :
                    scoresByOption.getOrDefault(option.getId(), List.of())) {

                if (decisionId.equals(
                        score.getFactor().getDecision().getId())) {

                    ratings.put(
                            score.getFactor().getName(),
                            score.getScore()
                    );
                }
            }

            List<ProsCons> notes =
                    notesByOption.getOrDefault(option.getId(), List.of());

            String pros = notes.stream()
                    .filter(note -> "PRO".equals(note.getType()))
                    .map(ProsCons::getText)
                    .collect(Collectors.joining("\n"));

            String cons = notes.stream()
                    .filter(note -> "CON".equals(note.getType()))
                    .map(ProsCons::getText)
                    .collect(Collectors.joining("\n"));

            evaluations.add(
                    new ComparisonResponse.OptionEvaluation(
                            option.getId(),
                            option.getOptionText(),
                            ratings,
                            pros,
                            cons
                    )
            );
        }

        List<ComparisonResponse.OptionRanking> rankings =
                calculateRankings(criteria, evaluations, weights);

        return new ComparisonResponse(
                decisionId,
                decision.getTitle(),
                userId.equals(decision.getCreatedBy()),
                criteria,
                evaluations,
                rankings,
                weights
        );
    }

    private List<ComparisonResponse.OptionRanking> calculateRankings(
            List<String> criteria,
            List<ComparisonResponse.OptionEvaluation> evaluations,
            Map<String, Integer> weights) {

        int maxScore = criteria.stream().mapToInt(c -> weights.get(c) * 5).sum();

        List<ComparisonResponse.OptionRanking> results =
                new ArrayList<>();

        if (maxScore == 0) {
            return results;
        }

        for (ComparisonResponse.OptionEvaluation evaluation
                : evaluations) {

            boolean complete = criteria.stream().allMatch(
                    criterion -> {
                        Integer rating =
                                evaluation.ratings().get(criterion);

                        return rating != null &&
                                rating >= 1 && rating <= 5;
                    }
            );

            if (!complete) {
                continue;
            }

            int total = criteria.stream()
                    .mapToInt(criterion ->
                            evaluation.ratings().get(criterion) * weights.get(criterion))
                    .sum();

            double percentage =
                    Math.round(total * 10000.0 / maxScore) / 100.0;

            results.add(
                    new ComparisonResponse.OptionRanking(
                            evaluation.optionId(),
                            evaluation.optionText(),
                            0,
                            total,
                            maxScore,
                            percentage
                    )
            );
        }

        if (results.size() < 2) {
            return List.of();
        }

        results.sort(
                Comparator.comparingInt(
                        ComparisonResponse.OptionRanking::totalScore
                ).reversed()
        );

        List<ComparisonResponse.OptionRanking> ranked =
                new ArrayList<>();

        int rank = 0;
        int previousScore = -1;

        for (int i = 0; i < results.size(); i++) {

            ComparisonResponse.OptionRanking item = results.get(i);

            if (item.totalScore() != previousScore) {
                rank = i + 1;
                previousScore = item.totalScore();
            }

            ranked.add(
                    new ComparisonResponse.OptionRanking(
                            item.optionId(),
                            item.optionText(),
                            rank,
                            item.totalScore(),
                            item.maxScore(),
                            item.percentage()
                    )
            );
        }

        return ranked;
    }

    private Decision findDecision(UUID decisionId) {

        return decisionRepository.findById(decisionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Decision not found"
                        )
                );
    }

    private void checkAccess(Decision decision, UUID userId) {

        if (!BoardAccess.canRead(decisionRepository, decision, userId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this private decision"
            );
        }
    }
}