package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class UpdateDiscussionCommentRequest {

    @NotBlank(message = "Comment text is required")
    @Size(max = 2000, message = "Comment must be at most 2000 characters")
    private String commentText;

    private Boolean suggestion;
    private Boolean expertAdvice;

    public String getCommentText() { return commentText; }
    public void setCommentText(String commentText) { this.commentText = commentText; }

    public Boolean getSuggestion() { return suggestion; }
    public void setSuggestion(Boolean suggestion) { this.suggestion = suggestion; }

    public Boolean getExpertAdvice() { return expertAdvice; }
    public void setExpertAdvice(Boolean expertAdvice) { this.expertAdvice = expertAdvice; }
}
