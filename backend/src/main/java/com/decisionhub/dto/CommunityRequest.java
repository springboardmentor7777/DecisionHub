package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CommunityRequest(

        @NotBlank(message = "Community name is required")
        @Size(max = 100)
        String name,

        @NotBlank(message = "Description is required")
        @Size(max = 500)
        String description,

        @NotBlank(message = "Category is required")
        @Pattern(
                regexp = "Career|Education|Technology|Travel|Finance|Lifestyle",
                message = "Invalid community category"
        )
        String category

) {
}
