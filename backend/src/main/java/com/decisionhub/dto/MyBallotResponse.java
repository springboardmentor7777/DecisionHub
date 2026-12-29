package com.decisionhub.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record MyBallotResponse(
        UUID decisionId,
        UUID selectedOptionId,
        List<UUID> selectedOptionIds,
        Map<UUID, Integer> selectedRatings
) {
}
