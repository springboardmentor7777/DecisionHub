
package com.decisionhub.dto;

import com.decisionhub.entity.Suggestion;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class SuggestionDtos {

    public record CreateSuggestionRequest(
            @NotBlank
            @Size(max = 200)
            String title,

            @NotBlank
            @Size(max = 5000)
            String description
    ) {}

    public record UpdateSuggestionStatusRequest(
            @NotBlank
            String status
    ) {}

    public record SuggestionResponse(
            Long id,
            Long decisionId,
            Long userId,
            String authorName,
            String title,
            String description,
            String status,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
        public static SuggestionResponse from(Suggestion suggestion) {
            return new SuggestionResponse(
                    suggestion.getId(),
                    suggestion.getDecision().getId(),
                    suggestion.getUser().getId(),
                    suggestion.getUser().getName(),
                    suggestion.getTitle(),
                    suggestion.getDescription(),
                    suggestion.getStatus(),
                    suggestion.getCreatedAt(),
                    suggestion.getUpdatedAt()
            );
        }
    }
}
