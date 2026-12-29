package com.decisionhub.service;

import com.decisionhub.dto.MyBallotResponse;
import com.decisionhub.dto.VoteRequest;
import com.decisionhub.dto.VoteResponse;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class VoteService {

    private final VoteRepository voteRepository;
    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;
    private final BallotRepository ballotRepository;

    // Preserve existing single-choice method
    @Transactional
    public Vote castVote(
            UUID decisionId,
            UUID optionId,
            UUID userId) {

        return submitBallot(
                new VoteRequest(decisionId, optionId),
                userId
        ).get(0);
    }

    // Submit all supported voting types
    @Transactional
    public VoteResponse castVote(
            VoteRequest request,
            UUID userId) {

        submitBallot(request, userId);

        return getResults(request.decisionId(), userId);
    }

    // Create ballot and save votes
    private List<Vote> submitBallot(
            VoteRequest request,
            UUID userId) {

        UUID decisionId = request.decisionId();

        Decision decision = findDecision(decisionId);

        checkAccess(decision, userId);

        if (!"OPEN".equals(decision.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This decision is not open for voting");
        }

        if (decision.getClosesAt() != null
                && !decision.getClosesAt()
                .isAfter(LocalDateTime.now())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Voting has ended");
        }

        // Prevent duplicate voting
        if (ballotRepository.existsByDecision_IdAndUserId(
                decisionId, userId)
                || voteRepository.existsByDecisionIdAndUserId(
                decisionId, userId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "User has already voted on this decision");
        }

        String pollType = getPollType(decision);

        List<UUID> selectedIds = new ArrayList<>();

        Map<UUID, Integer> ratings = new HashMap<>();

        // Validate voting request
        switch (pollType) {

            case "SINGLE_CHOICE" -> {

                if (request.optionId() == null
                        || request.optionIds() != null
                        || request.ratings() != null) {

                    throw badRequest(
                            "Select exactly one option");
                }

                selectedIds.add(request.optionId());
            }

            case "MULTIPLE_CHOICE" -> {

                if (request.optionId() != null
                        || request.ratings() != null
                        || request.optionIds() == null
                        || request.optionIds().isEmpty()) {

                    throw badRequest(
                            "Select one or more options");
                }

                selectedIds.addAll(request.optionIds());

                if (selectedIds.contains(null)
                        || new HashSet<>(selectedIds).size()
                        != selectedIds.size()) {

                    throw badRequest(
                            "Invalid or duplicate options");
                }
            }

            case "RATING_BASED" -> {

                if (request.optionId() != null
                        || request.optionIds() != null
                        || request.ratings() == null
                        || request.ratings().isEmpty()) {

                    throw badRequest(
                            "Provide ratings for all options");
                }

                ratings.putAll(request.ratings());

                for (Map.Entry<UUID, Integer> entry
                        : ratings.entrySet()) {

                    if (entry.getKey() == null
                            || entry.getValue() == null
                            || entry.getValue() < 1
                            || entry.getValue() > 5) {

                        throw badRequest(
                                "Ratings must be between 1 and 5");
                    }
                }

                selectedIds.addAll(ratings.keySet());
            }

            default -> throw badRequest(
                    "Unsupported voting type");
        }

        // Retrieve valid decision options
        List<Option> decisionOptions =
                optionRepository.findByDecision_Id(decisionId);

        Map<UUID, Option> validOptions = new HashMap<>();

        for (Option option : decisionOptions) {
            validOptions.put(option.getId(), option);
        }

        // Prevent voting for another decision's options
        for (UUID optionId : selectedIds) {

            if (!validOptions.containsKey(optionId)) {
                throw badRequest(
                        "Option does not belong to this decision");
            }
        }

        // Rating-based voting requires all options
        if ("RATING_BASED".equals(pollType)
                && !ratings.keySet().equals(
                validOptions.keySet())) {

            throw badRequest(
                    "Please rate every option");
        }

        try {

            // Create one ballot per user
            Ballot ballot = Ballot.builder()
                    .decision(decision)
                    .userId(userId)
                    .build();

            ballot = ballotRepository.saveAndFlush(ballot);

            List<Vote> votes = new ArrayList<>();

            LocalDateTime votedAt = LocalDateTime.now();

            // Save selected options under the same ballot
            for (UUID optionId : selectedIds) {

                Vote vote = Vote.builder()
                        .decision(decision)
                        .option(validOptions.get(optionId))
                        .userId(userId)
                        .ballotId(ballot.getId())
                        .rating(ratings.get(optionId))
                        .votedAt(votedAt)
                        .build();

                votes.add(vote);
            }

            return voteRepository.saveAllAndFlush(votes);

        } catch (DataIntegrityViolationException ex) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Vote could not be saved due to a database constraint",
                    ex);
        }
    }

    // Calculate voting results
    @Transactional(readOnly = true)
    public VoteResponse getResults(
            UUID decisionId,
            UUID userId) {

        Decision decision = findDecision(decisionId);

        checkAccess(decision, userId);

        String pollType = getPollType(decision);

        // Count participants, not selected options
        long totalVotes =
                ballotRepository.countByDecision_Id(decisionId);

        List<Vote> allVotes =
                voteRepository.findAllByDecision_Id(decisionId);

        List<VoteResponse.OptionResult> results =
                optionRepository.findByDecision_Id(decisionId)
                        .stream()
                        .map(option -> {

                            List<Vote> optionVotes =
                                    allVotes.stream()
                                            .filter(vote ->
                                                    option.getId().equals(
                                                            vote.getOption()
                                                                    .getId()))
                                            .toList();

                            long count = optionVotes.size();

                            Double averageRating = null;

                            double percentage;

                            if ("RATING_BASED".equals(pollType)) {

                                if (!optionVotes.isEmpty()) {

                                    averageRating = round(
                                            optionVotes.stream()
                                                    .map(Vote::getRating)
                                                    .filter(Objects::nonNull)
                                                    .mapToInt(Integer::intValue)
                                                    .average()
                                                    .orElse(0.0));
                                }

                                percentage = averageRating == null
                                        ? 0.0
                                        : round(
                                        averageRating * 100.0 / 5.0);

                            } else {

                                percentage = totalVotes == 0
                                        ? 0.0
                                        : round(
                                        count * 100.0 / totalVotes);
                            }

                            return new VoteResponse.OptionResult(
                                    option.getId(),
                                    option.getOptionText(),
                                    count,
                                    percentage,
                                    averageRating);
                        })
                        .toList();

        // Retrieve only the current user's selections
        List<Vote> userVotes =
                allVotes.stream()
                        .filter(vote -> userId.equals(vote.getUserId()))
                        .toList();

        List<UUID> selectedOptionIds =
                userVotes.stream()
                        .map(vote -> vote.getOption().getId())
                        .toList();

        Map<UUID, Integer> selectedRatings =
                new HashMap<>();

        for (Vote vote : userVotes) {

            if (vote.getRating() != null) {

                selectedRatings.put(
                        vote.getOption().getId(),
                        vote.getRating());
            }
        }

        UUID selectedOptionId =
                "SINGLE_CHOICE".equals(pollType)
                        && !selectedOptionIds.isEmpty()
                        ? selectedOptionIds.get(0)
                        : null;

        boolean hasVoted =
                !userVotes.isEmpty()
                        || ballotRepository.existsByDecision_IdAndUserId(
                        decisionId, userId);

        return new VoteResponse(
                decisionId,
                decision.getTitle(),
                totalVotes,
                hasVoted,
                selectedOptionId,
                results,
                pollType,
                decision.isAnonymous(),
                selectedOptionIds,
                selectedRatings
        );
    }

    // The current user's own selections across all decisions, in one query
    @Transactional(readOnly = true)
    public List<MyBallotResponse> getMyBallots(UUID userId) {

        Map<Decision, List<Vote>> byDecision = new IdentityHashMap<>();

        for (Vote vote : voteRepository.findAllWithDecisionByUserId(userId)) {
            byDecision.computeIfAbsent(vote.getDecision(), d -> new ArrayList<>()).add(vote);
        }

        return byDecision.entrySet().stream().map(entry -> {

            List<UUID> optionIds = entry.getValue().stream()
                    .map(vote -> vote.getOption().getId())
                    .toList();

            Map<UUID, Integer> ratings = new HashMap<>();

            for (Vote vote : entry.getValue()) {
                if (vote.getRating() != null) {
                    ratings.put(vote.getOption().getId(), vote.getRating());
                }
            }

            return new MyBallotResponse(
                    entry.getKey().getId(),
                    "SINGLE_CHOICE".equals(getPollType(entry.getKey()))
                            ? optionIds.get(0) : null,
                    optionIds,
                    ratings);
        }).toList();
    }

    // Find decision
    private Decision findDecision(UUID decisionId) {

        return decisionRepository.findById(decisionId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Decision not found"));
    }

    // Validate public/private access
    private void checkAccess(
            Decision decision,
            UUID userId) {

        if (!BoardAccess.canRead(decisionRepository, decision, userId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this private decision");
        }
    }

    // Support existing decisions
    private String getPollType(Decision decision) {

        return decision.getPollType() == null
                ? "SINGLE_CHOICE"
                : decision.getPollType();
    }

    // Round results to two decimal places
    private double round(double value) {

        return Math.round(value * 100.0) / 100.0;
    }

    private ResponseStatusException badRequest(
            String message) {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                message);
    }
}