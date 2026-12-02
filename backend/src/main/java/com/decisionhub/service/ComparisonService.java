package com.decisionhub.service;

import com.decisionhub.dto.ApiDtos.ComparisonResponse;
import com.decisionhub.dto.ApiDtos.CriterionRequest;
import com.decisionhub.dto.ApiDtos.CriterionResponse;
import com.decisionhub.dto.ApiDtos.CriterionScore;
import com.decisionhub.dto.ApiDtos.OptionComparison;
import com.decisionhub.dto.ApiDtos.RatingEntry;
import com.decisionhub.dto.ApiDtos.RatingsRequest;
import com.decisionhub.entity.ComparisonCriterion;
import com.decisionhub.entity.CriterionType;
import com.decisionhub.entity.DecisionBoard;
import com.decisionhub.entity.DecisionOption;
import com.decisionhub.entity.OptionRating;
import com.decisionhub.repository.ComparisonCriterionRepository;
import com.decisionhub.repository.OptionRatingRepository;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Weighted option comparison.
 *
 * Each criterion has a weight (1-10) and a type. Every option is rated 1-10 per criterion.
 * A rating is converted to a 0-1 value: BENEFIT = (rating - 1) / 9, COST = (10 - rating) / 9.
 * An option's score (0-100) is the weighted average of its rated criteria. Each criterion's
 * "points" are its share of that score, so the points add up to the score.
 * Options are ranked by score (ties share a rank). Options with no ratings are not ranked.
 */
@Service
public class ComparisonService {
    private static final int MAX_CRITERIA = 15;
    private static final int MIN_RATING = 1;
    private static final int MAX_RATING = 10;
    private static final int DEFAULT_WEIGHT = 5;

    private record StandardFactor(String name, CriterionType type) {}

    private static final List<StandardFactor> STANDARD_FACTORS = List.of(
            new StandardFactor("Cost", CriterionType.COST),
            new StandardFactor("Benefits", CriterionType.BENEFIT),
            new StandardFactor("Risk", CriterionType.COST),
            new StandardFactor("Time", CriterionType.COST),
            new StandardFactor("Convenience", CriterionType.BENEFIT));

    private record Draft(DecisionOption option, Double score, int rated, boolean complete,
                         List<CriterionScore> breakdown) {}

    private final BoardService boardService;
    private final ComparisonCriterionRepository criteria;
    private final OptionRatingRepository ratings;

    public ComparisonService(BoardService boardService, ComparisonCriterionRepository criteria,
                             OptionRatingRepository ratings) {
        this.boardService = boardService;
        this.criteria = criteria;
        this.ratings = ratings;
    }

    @Transactional(readOnly = true)
    public List<CriterionResponse> criteria(Long boardId, String email) {
        DecisionBoard board = boardService.accessibleBoard(boardId, email);
        return criteria.findAllByBoard_IdOrderByIdAsc(board.getId()).stream()
                .map(ComparisonService::toResponse).toList();
    }

    @Transactional
    public CriterionResponse addCriterion(Long boardId, String email, CriterionRequest request) {
        DecisionBoard board = boardService.ownedBoard(boardId, email);
        String name = request.name().trim();
        List<ComparisonCriterion> existing = criteria.findAllByBoard_IdOrderByIdAsc(boardId);
        assertCapacity(existing.size(), 1);
        assertNameFree(existing, name, null);
        ComparisonCriterion saved = criteria.save(
                new ComparisonCriterion(board, name, weightOf(request), request.type()));
        return toResponse(saved);
    }

    @Transactional
    public CriterionResponse updateCriterion(Long boardId, Long criterionId, String email, CriterionRequest request) {
        boardService.ownedBoard(boardId, email);
        ComparisonCriterion criterion = findCriterion(boardId, criterionId);
        String name = request.name().trim();
        assertNameFree(criteria.findAllByBoard_IdOrderByIdAsc(boardId), name, criterionId);
        criterion.update(name, weightOf(request), request.type());
        return toResponse(criterion);
    }

    @Transactional
    public void deleteCriterion(Long boardId, Long criterionId, String email) {
        boardService.ownedBoard(boardId, email);
        ComparisonCriterion criterion = findCriterion(boardId, criterionId);
        ratings.deleteAllByCriterion_Id(criterionId);
        ratings.flush();
        criteria.delete(criterion);
    }

    /** Adds Cost, Benefits, Risk, Time and Convenience, skipping any that already exist. */
    @Transactional
    public List<CriterionResponse> addStandardCriteria(Long boardId, String email) {
        DecisionBoard board = boardService.ownedBoard(boardId, email);
        List<ComparisonCriterion> all = new ArrayList<>(criteria.findAllByBoard_IdOrderByIdAsc(boardId));
        List<StandardFactor> missing = STANDARD_FACTORS.stream()
                .filter(factor -> all.stream().noneMatch(existing -> existing.getName().equalsIgnoreCase(factor.name())))
                .toList();
        assertCapacity(all.size(), missing.size());
        for (StandardFactor factor : missing) {
            all.add(criteria.save(new ComparisonCriterion(board, factor.name(), DEFAULT_WEIGHT, factor.type())));
        }
        return all.stream().map(ComparisonService::toResponse).toList();
    }

    /** Sets (or clears, when value is null) the ratings of one option. Returns the updated comparison. */
    @Transactional
    public ComparisonResponse setRatings(Long boardId, Long optionId, String email, RatingsRequest request) {
        DecisionBoard board = boardService.ownedBoard(boardId, email);
        DecisionOption option = board.getOptions().stream()
                .filter(candidate -> candidate.getId().equals(optionId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Option not found"));

        Set<Long> seen = new HashSet<>();
        for (RatingEntry entry : request.ratings()) {
            if (!seen.add(entry.criterionId())) {
                throw new IllegalArgumentException("Each criterion can only appear once in a request");
            }
        }
        for (RatingEntry entry : request.ratings()) {
            ComparisonCriterion criterion = findCriterion(boardId, entry.criterionId());
            Optional<OptionRating> current = ratings.findByOption_IdAndCriterion_Id(optionId, criterion.getId());
            if (entry.value() == null) {
                current.ifPresent(ratings::delete);
            } else if (current.isPresent()) {
                current.get().setValue(entry.value());
            } else {
                ratings.save(new OptionRating(option, criterion, entry.value()));
            }
        }
        ratings.flush();
        return build(board);
    }

    @Transactional(readOnly = true)
    public ComparisonResponse comparison(Long boardId, String email) {
        return build(boardService.accessibleBoard(boardId, email));
    }

    // ---------- scoring ----------

    private ComparisonResponse build(DecisionBoard board) {
        List<ComparisonCriterion> criteriaList = criteria.findAllByBoard_IdOrderByIdAsc(board.getId());

        Map<Long, Map<Long, Integer>> ratingsByOption = new HashMap<>();
        for (OptionRating rating : ratings.findAllByCriterion_Board_Id(board.getId())) {
            ratingsByOption.computeIfAbsent(rating.getOption().getId(), key -> new HashMap<>())
                    .put(rating.getCriterion().getId(), rating.getValue());
        }

        List<Draft> drafts = new ArrayList<>();
        for (DecisionOption option : board.getOptions()) {
            drafts.add(draft(option, criteriaList, ratingsByOption.getOrDefault(option.getId(), Map.of())));
        }

        List<Draft> scored = drafts.stream()
                .filter(draft -> draft.score() != null)
                .sorted(Comparator.comparing(Draft::score, Comparator.reverseOrder()))
                .toList();

        List<OptionComparison> ordered = new ArrayList<>();
        int position = 0;
        int rank = 0;
        Double previousScore = null;
        for (Draft draft : scored) {
            position++;
            if (previousScore == null || Double.compare(draft.score(), previousScore) != 0) {
                rank = position; // equal scores share a rank (1, 1, 3)
                previousScore = draft.score();
            }
            ordered.add(toComparison(draft, rank));
        }
        for (Draft draft : drafts) {
            if (draft.score() == null) {
                ordered.add(toComparison(draft, null));
            }
        }

        boolean complete = !criteriaList.isEmpty() && !drafts.isEmpty()
                && drafts.stream().allMatch(Draft::complete);
        List<CriterionResponse> criteriaResponses = criteriaList.stream().map(ComparisonService::toResponse).toList();
        return new ComparisonResponse(board.getId(), complete, criteriaResponses, ordered);
    }

    private Draft draft(DecisionOption option, List<ComparisonCriterion> criteriaList, Map<Long, Integer> given) {
        int ratedWeight = 0;
        int rated = 0;
        for (ComparisonCriterion criterion : criteriaList) {
            if (given.containsKey(criterion.getId())) {
                ratedWeight += criterion.getWeight();
                rated++;
            }
        }

        double span = MAX_RATING - MIN_RATING;
        double total = 0;
        List<CriterionScore> breakdown = new ArrayList<>();
        for (ComparisonCriterion criterion : criteriaList) {
            Integer value = given.get(criterion.getId());
            Double points = null;
            if (value != null) {
                double normalized = criterion.getType() == CriterionType.COST
                        ? (MAX_RATING - value) / span
                        : (value - MIN_RATING) / span;
                double raw = criterion.getWeight() * normalized / ratedWeight * 100.0;
                total += raw;
                points = round1(raw);
            }
            breakdown.add(new CriterionScore(criterion.getId(), criterion.getName(), criterion.getType(),
                    criterion.getWeight(), value, points));
        }
        Double score = rated == 0 ? null : round1(total);
        boolean complete = !criteriaList.isEmpty() && rated == criteriaList.size();
        return new Draft(option, score, rated, complete, breakdown);
    }

    private OptionComparison toComparison(Draft draft, Integer rank) {
        DecisionOption option = draft.option();
        return new OptionComparison(option.getId(), option.getName(), rank, draft.score(), draft.rated(),
                draft.complete(), lines(option.getPros()), lines(option.getCons()), option.getScore(),
                draft.breakdown());
    }

    /** Splits a pros/cons text into one entry per line, ignoring blank lines and leading bullet marks. */
    static List<String> lines(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        return Arrays.stream(text.split("\\R"))
                .map(String::trim)
                .map(line -> line.replaceFirst("^[-*\u2022]\\s*", ""))
                .filter(line -> !line.isEmpty())
                .toList();
    }

    // ---------- helpers ----------

    private ComparisonCriterion findCriterion(Long boardId, Long criterionId) {
        return criteria.findByIdAndBoard_Id(criterionId, boardId)
                .orElseThrow(() -> new ResourceNotFoundException("Criterion not found"));
    }

    private static int weightOf(CriterionRequest request) {
        return request.weight() == null ? DEFAULT_WEIGHT : request.weight();
    }

    private static void assertCapacity(int existing, int toAdd) {
        if (existing + toAdd > MAX_CRITERIA) {
            throw new ConflictException("A board can have at most " + MAX_CRITERIA + " criteria");
        }
    }

    private static void assertNameFree(List<ComparisonCriterion> existing, String name, Long ignoreId) {
        boolean taken = existing.stream()
                .anyMatch(criterion -> !criterion.getId().equals(ignoreId) && criterion.getName().equalsIgnoreCase(name));
        if (taken) {
            throw new ConflictException("A criterion named \"" + name + "\" already exists on this board");
        }
    }

    private static CriterionResponse toResponse(ComparisonCriterion criterion) {
        return new CriterionResponse(criterion.getId(), criterion.getName(), criterion.getWeight(), criterion.getType());
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
