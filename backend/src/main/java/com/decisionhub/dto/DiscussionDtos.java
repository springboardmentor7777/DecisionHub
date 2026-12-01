package com.decisionhub.dto;

import com.decisionhub.entity.DiscussionComment;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class DiscussionDtos {
    private DiscussionDtos() {}

    public record CreateCommentRequest(
            @NotBlank @Size(max = 5000) String text,
            Long parentCommentId) {}

    public record CommentResponse(
            Long id,
            Long decisionId,
            Long parentCommentId,
            Long userId,
            String authorName,
            String text,
            LocalDateTime createdAt) {
        public static CommentResponse from(DiscussionComment comment) {
            return new CommentResponse(
                    comment.getId(),
                    comment.getDecision().getId(),
                    comment.getParent() == null ? null : comment.getParent().getId(),
                    comment.getAuthor().getId(),
                    comment.getAuthor().getName(),
                    comment.getText(),
                    comment.getCreatedAt());
        }
    }
}
