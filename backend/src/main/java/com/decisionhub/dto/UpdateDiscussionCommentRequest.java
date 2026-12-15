package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public class UpdateDiscussionCommentRequest {

    @NotBlank(message = "Comment text is required")
    @Size(max = 2000, message = "Comment must be at most 2000 characters")
    private String commentText;

    private Boolean suggestion;
    private Boolean expertAdvice;

    @Size(max = 10, message = "At most 10 users can be mentioned in a comment")
    private List<@NotNull(message = "Mentioned user ID must not be null") Long> mentionedUserIds;

    public String getCommentText() { return commentText; }
    public void setCommentText(String commentText) { this.commentText = commentText; }

    public Boolean getSuggestion() { return suggestion; }
    public void setSuggestion(Boolean suggestion) { this.suggestion = suggestion; }

    public Boolean getExpertAdvice() { return expertAdvice; }
    public void setExpertAdvice(Boolean expertAdvice) { this.expertAdvice = expertAdvice; }

    public List<Long> getMentionedUserIds() { return mentionedUserIds; }
    public void setMentionedUserIds(List<Long> mentionedUserIds) { this.mentionedUserIds = mentionedUserIds; }
}
