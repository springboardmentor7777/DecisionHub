package com.decisionhub.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record VoteResponse(

        UUID decisionId,
        String title,
        long totalVotes,
        boolean hasVoted,
        UUID selectedOptionId,
        List<OptionResult> results,
        String pollType,
        boolean anonymous,
        List<UUID> selectedOptionIds,
        Map<UUID, Integer> selectedRatings

) {

    public VoteResponse(
            UUID decisionId,
            String title,
            long totalVotes,
            boolean hasVoted,
            UUID selectedOptionId,
            List<OptionResult> results
    ) {
        this(
                decisionId,
                title,
                totalVotes,
                hasVoted,
                selectedOptionId,
                results,
                "SINGLE_CHOICE",
                false,
                selectedOptionId == null
                        ? List.of()
                        : List.of(selectedOptionId),
                Map.of()
        );
    }

    public record OptionResult(
            UUID optionId,
            String optionText,
            long voteCount,
            double percentage,
            Double averageRating
    ) {

        public OptionResult(
                UUID optionId,
                String optionText,
                long voteCount,
                double percentage
        ) {
            this(
                    optionId,
                    optionText,
                    voteCount,
                    percentage,
                    null
            );
        }
    }
}