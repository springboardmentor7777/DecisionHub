package com.decisionhub.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record VoteRequest(

        @NotNull(message = "Decision ID is required")
        UUID decisionId,

        UUID optionId,

        List<@NotNull UUID> optionIds,

        Map<@NotNull UUID, @NotNull @Min(1) @Max(5) Integer> ratings

) {

        public VoteRequest(UUID decisionId, UUID optionId) {
                this(decisionId, optionId, null, null);
        }
}