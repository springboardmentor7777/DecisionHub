package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class DiscussionCommentRequest {

    @NotBlank(message = "Comment text is required")
    @Size(max = 2000, message = "Comment must be at most 2000 characters")
    private String commentText;

    private Long parentId;
    private Boolean suggestion = false;
    private Boolean expertAdvice = false;

    public String getCommentText() { return commentText; }
    public void setCommentText(String commentText) { this.commentText = commentText; }

    public Long getParentId() { return parentId; }
    public void setParentId(Long parentId) { this.parentId = parentId; }

    public Boolean getSuggestion() { return suggestion; }
    public void setSuggestion(Boolean suggestion) { this.suggestion = suggestion; }

    public Boolean getExpertAdvice() { return expertAdvice; }
    public void setExpertAdvice(Boolean expertAdvice) { this.expertAdvice = expertAdvice; }
}
