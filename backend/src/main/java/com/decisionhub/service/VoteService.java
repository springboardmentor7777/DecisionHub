
package com.decisionhub.service;

import com.decisionhub.dto.DecisionResultsResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class VoteService {

    private final VoteRepository voteRepository;
    private final UserRepository userRepository;
    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;

    public VoteService(
            VoteRepository voteRepository,
            UserRepository userRepository,
            DecisionRepository decisionRepository,
            OptionRepository optionRepository) {
        this.voteRepository = voteRepository;
        this.userRepository = userRepository;
        this.decisionRepository = decisionRepository;
        this.optionRepository = optionRepository;
    }

    public Vote castVote(Long decisionId, Long optionId, Integer rating) {

        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("User not found"));

        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found"));

        if (!"OPEN".equals(decision.getStatus())) {
            throw new IllegalStateException("Voting is closed for this decision");
        }
        if (decision.getEndsAt() != null && !decision.getEndsAt().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Voting period has ended");
        }

        // D3 — Poll-type-aware duplicate-vote guard.
        //
        // SINGLE_CHOICE / RATING: one vote per user per decision (original B6 rule).
        // MULTIPLE_CHOICE: multiple different options allowed per user per decision;
        //   only the same option twice is blocked (also enforced by DB unique index).
        //
        // The database (V1) enforces UNIQUE(decision_id, user_id, option_id), so
        // the same option cannot be inserted twice regardless of this service check.
        // This service guard provides a clear 409 message before hitting the DB.
        String pollType = decision.getPollType();
        if ("RATING".equals(pollType)) {
            if (optionId != null || rating == null || rating < 1 || rating > 5) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Rating polls require a rating from 1 to 5 and no optionId");
            }
        } else if ("SINGLE_CHOICE".equals(pollType) || "MULTIPLE_CHOICE".equals(pollType)) {
            if (optionId == null || rating != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Option polls require an optionId and no rating");
            }
        } else {
            throw new IllegalStateException("Unsupported poll type");
        }
        if ("MULTIPLE_CHOICE".equals(pollType)) {
            // Block re-selecting the same option; allow any other option.
            if (optionId != null && voteRepository.existsByUser_UserIdAndDecision_DecisionIdAndOption_OptionId(
                    user.getUserId(), decision.getDecisionId(), optionId)) {
                throw new IllegalStateException("You have already selected this option");
            }
        } else {
            // SINGLE_CHOICE, RATING, or any unrecognised type: one vote per user.
            if (voteRepository.existsByUser_UserIdAndDecision_DecisionId(
                    user.getUserId(), decision.getDecisionId())) {
                throw new IllegalStateException("User has already voted on this decision");
            }
        }

        Vote vote = new Vote();
        vote.setUser(user);
        vote.setDecision(decision);
        vote.setVotedAt(LocalDateTime.now());

        if (optionId != null) {
            Option option = optionRepository.findById(optionId)
                    .orElseThrow(() -> new IllegalArgumentException("Option not found"));
            if (!decisionId.equals(option.getDecision().getDecisionId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Option does not belong to this decision");
            }
            vote.setOption(option);
        }

        vote.setRating(rating);

        return voteRepository.save(vote);
    }

    public DecisionResultsResponse getResults(Long decisionId) {
        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found"));
        long totalVotes = voteRepository.countByDecision_DecisionId(decisionId);
        Object[] ratingSummary = voteRepository.summarizeRatingsByDecisionId(decisionId);
        double average = ((Number) ratingSummary[0]).doubleValue();
        long ratingCount = ((Number) ratingSummary[1]).longValue();

        List<Option> options = optionRepository.findByDecision_DecisionIdOrderByCreatedAtAsc(decisionId);
        List<Long> optionIds = options.stream().map(Option::getOptionId).toList();
        Map<Long, Long> voteCounts = optionIds.isEmpty() ? Map.of() : voteRepository
                .countVotesGroupedByOptionIds(optionIds).stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
        List<DecisionResultsResponse.OptionResult> results = new ArrayList<>();
        for (Option option : options) {
            long count = voteCounts.getOrDefault(option.getOptionId(), 0L);
            double percentage = totalVotes == 0 ? 0 : count * 100.0 / totalVotes;
            results.add(new DecisionResultsResponse.OptionResult(
                    option.getOptionId(), option.getOptionText(), count, percentage, 0));
        }
        results.sort(Comparator.comparingLong(DecisionResultsResponse.OptionResult::getVoteCount).reversed()
                .thenComparing(DecisionResultsResponse.OptionResult::getOptionId));
        List<DecisionResultsResponse.OptionResult> ranked = new ArrayList<>();
        int rank = 0;
        long previousCount = Long.MIN_VALUE;
        for (int i = 0; i < results.size(); i++) {
            DecisionResultsResponse.OptionResult result = results.get(i);
            if (result.getVoteCount() != previousCount) rank = i + 1;
            previousCount = result.getVoteCount();
            ranked.add(new DecisionResultsResponse.OptionResult(result.getOptionId(), result.getOptionText(),
                    result.getVoteCount(), result.getPercentage(), rank));
        }
        return new DecisionResultsResponse(decisionId, decision.getPollType(), totalVotes,
                ratingCount == 0 ? null : average, ratingCount, ranked);
    }
}
