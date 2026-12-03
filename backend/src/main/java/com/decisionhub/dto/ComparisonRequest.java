package com.decisionhub.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record ComparisonRequest(

        @NotEmpty
        List<@NotBlank @Size(max = 100) String> criteria,

        @NotNull
        @Size(min = 2)
        List<@NotNull @Valid OptionEvaluation> evaluations,

        Map<@NotBlank String,
            @NotNull @Min(1) @Max(5) Integer> weights

) {

    public ComparisonRequest(
            List<String> criteria,
            List<OptionEvaluation> evaluations) {
        this(criteria, evaluations, null);
    }

    public record OptionEvaluation(

            @NotNull
            UUID optionId,

            @NotEmpty
            Map<
                    @NotBlank String,
                    @NotNull @Min(1) @Max(5) Integer
                    > ratings,

            @Size(max = 5000)
            String pros,

            @Size(max = 5000)
            String cons

    ) {}
}