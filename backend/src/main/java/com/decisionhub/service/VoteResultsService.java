package com.decisionhub.service;

import com.decisionhub.dto.VoteResultsResponse;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.Option;
import com.decisionhub.entity.Vote;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import com.decisionhub.repository.VoteRepository;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class VoteResultsService {

    private final DecisionRepository decisionRepo;
    private final OptionRepository optionRepo;
    private final VoteRepository voteRepo;

    public VoteResultsService(
            DecisionRepository decisionRepo,
            OptionRepository optionRepo,
            VoteRepository voteRepo) {
        this.decisionRepo = decisionRepo;
        this.optionRepo = optionRepo;
        this.voteRepo = voteRepo;
    }

    /**
     * Returns full vote results for a decision.
     * For PRIVATE decisions, only the creator may access results.
     * For ANONYMOUS decisions, voter identities are not exposed (already
     *   the case — this API never returns voter names, only counts).
     */
    public VoteResultsResponse getResults(Long decisionId) {
        Decision decision = decisionRepo.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found"));

        // Privacy: PRIVATE decisions restricted to creator
        if ("PRIVATE".equals(decision.getVisibility())) {
            String currentEmail = SecurityContextHolder.getContext()
                    .getAuthentication().getName();
            if (decision.getCreatedBy() == null
                    || !decision.getCreatedBy().getEmail().equals(currentEmail)) {
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.FORBIDDEN,
                        "You do not have permission to view this poll's results");
            }
        }

        VoteResultsResponse response = new VoteResultsResponse();
        response.setDecisionId(decision.getDecisionId());
        response.setTitle(decision.getTitle());
        response.setPollType(decision.getPollType());
        response.setVisibility(decision.getVisibility());

        if ("RATING".equals(decision.getPollType())) {
            buildRatingResults(decision, response);
        } else {
            buildOptionResults(decision, response);
        }

        return response;
    }

    private void buildRatingResults(Decision decision, VoteResultsResponse response) {
        // All votes for this decision (RATING polls have no option_id)
        List<Vote> votes = voteRepo.findByDecisionId(decision.getDecisionId())
                .stream()
                .filter(v -> v.getRating() != null)
                .collect(Collectors.toList());

        response.setTotalVotes(votes.size());

        if (votes.isEmpty()) {
            response.setAverageRating(0.0);
            // Distribution: 1-5 → all 0
            Map<Integer, Long> dist = new LinkedHashMap<>();
            for (int i = 1; i <= 5; i++) dist.put(i, 0L);
            response.setRatingDistribution(dist);
        } else {
            double avg = votes.stream()
                    .mapToInt(Vote::getRating)
                    .average()
                    .orElse(0.0);
            // Round to 1 decimal
            response.setAverageRating(Math.round(avg * 10.0) / 10.0);

            Map<Integer, Long> dist = new LinkedHashMap<>();
            for (int i = 1; i <= 5; i++) {
                final int star = i;
                dist.put(star, votes.stream().filter(v -> v.getRating() == star).count());
            }
            response.setRatingDistribution(dist);
        }
    }

    private void buildOptionResults(Decision decision, VoteResultsResponse response) {
        List<Option> options = optionRepo.findByDecision_DecisionIdOrderByCreatedAt(
                decision.getDecisionId());

        if (options.isEmpty()) {
            response.setTotalVotes(0);
            response.setOptionResults(Collections.emptyList());
            return;
        }

        List<Long> optionIds = options.stream()
                .map(Option::getOptionId)
                .collect(Collectors.toList());

        // Bulk count query
        List<Object[]> countRows = voteRepo.countVotesGroupedByOptionIds(optionIds);
        Map<Long, Long> countMap = new HashMap<>();
        for (Object[] row : countRows) {
            countMap.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }

        long totalVotes = countMap.values().stream().mapToLong(Long::longValue).sum();
        response.setTotalVotes(totalVotes);

        List<VoteResultsResponse.OptionResult> results = options.stream()
                .map(opt -> {
                    VoteResultsResponse.OptionResult or = new VoteResultsResponse.OptionResult();
                    or.setOptionId(opt.getOptionId());
                    or.setOptionText(opt.getOptionText());
                    long count = countMap.getOrDefault(opt.getOptionId(), 0L);
                    or.setVoteCount(count);
                    or.setPercentage(totalVotes > 0
                            ? Math.round((count * 100.0 / totalVotes) * 10.0) / 10.0
                            : 0.0);
                    return or;
                })
                .collect(Collectors.toList());

        response.setOptionResults(results);
    }
}
