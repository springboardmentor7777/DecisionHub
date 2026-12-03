package com.decisionhub.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record ComparisonResponse(

        UUID decisionId,
        String title,
        boolean canEdit,
        List<String> criteria,
        List<OptionEvaluation> evaluations,
        List<OptionRanking> rankings

) {

    public record OptionEvaluation(

            UUID optionId,
            String optionText,
            Map<String, Integer> ratings,
            String pros,
            String cons

    ) {}

    public record OptionRanking(

            UUID optionId,
            String optionText,
            int rank,
            int totalScore,
            int maxScore,
            double percentage

    ) {}
}