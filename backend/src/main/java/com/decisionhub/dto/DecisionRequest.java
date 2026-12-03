package com.decisionhub.dto;

import jakarta.validation.constraints.*;
import java.util.List;

public record DecisionRequest(

        @NotBlank(message = "Title is required")
        @Size(max = 255)
        String title,

        @NotNull
        @Pattern(regexp = "PUBLIC|PRIVATE")
        String visibility,

        @NotNull
        @Size(min = 2, message = "At least two options are required")
        List<@NotBlank @Size(max = 255) String> options,

        @Pattern(
                regexp = "SINGLE_CHOICE|MULTIPLE_CHOICE|RATING_BASED",
                message = "Invalid voting type"
        )
        String pollType,

        Boolean anonymous

) {

        public DecisionRequest(
                String title,
                String visibility,
                List<String> options
        ) {
                this(title, visibility, options, null, null);
        }
}