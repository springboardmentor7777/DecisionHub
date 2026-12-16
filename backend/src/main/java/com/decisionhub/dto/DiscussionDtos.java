
package com.decisionhub.dto;

import com.decisionhub.entity.DiscussionComment;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class DiscussionDtos {
    private DiscussionDtos() {}

    public record CreateCommentRequest(
            @NotBlank @Size(max = 5000) String text,
            Long parentCommentId) {}
    public record ExpertAdviceRequest(
        boolean expertAdvice) {}
    public record CommentResponse(
            Long id,
            Long decisionId,
            Long parentCommentId,
            Long userId,
            String authorName,
            String text,
            boolean expertAdvice,
            LocalDateTime createdAt,
            List<CommentResponse> replies) {

        public static CommentResponse from(DiscussionComment comment) {
            return new CommentResponse(
                    comment.getId(),
                    comment.getDecision().getId(),
                    comment.getParent() == null
                            ? null : comment.getParent().getId(),
                    comment.getAuthor().getId(),
                    comment.getAuthor().getName(),
                    comment.getText(),
                    comment.isExpertAdvice(),
                    comment.getCreatedAt(),
                    comment.getReplies().stream()
                            .map(CommentResponse::from)
                            .toList()
            );
        }
    }
}
