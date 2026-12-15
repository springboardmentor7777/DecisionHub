package com.decisionhub.dto;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class DiscussionCommentResponse {

    private Long commentId;
    private Long discussionId;
    private Long userId;
    private String userFullName;
    private String userEmail;
    private Long parentCommentId;
    private String commentText;
    private boolean suggestion;
    private boolean expertAdvice;
    private boolean highlighted;
    private String highlightedByEmail;
    private boolean hidden;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<MentionResponse> mentions = new ArrayList<>();
    private List<DiscussionCommentResponse> replies = new ArrayList<>();

    public DiscussionCommentResponse() {
    }

    public DiscussionCommentResponse(
            Long commentId,
            Long discussionId,
            Long userId,
            String userFullName,
            String userEmail,
            Long parentCommentId,
            String commentText,
            boolean suggestion,
            boolean expertAdvice,
            boolean highlighted,
            String highlightedByEmail,
            boolean hidden,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
        this(commentId, discussionId, userId, userFullName, userEmail, parentCommentId,
                commentText, suggestion, expertAdvice, highlighted, highlightedByEmail,
                hidden, createdAt, updatedAt, List.of());
    }

    public DiscussionCommentResponse(
            Long commentId,
            Long discussionId,
            Long userId,
            String userFullName,
            String userEmail,
            Long parentCommentId,
            String commentText,
            boolean suggestion,
            boolean expertAdvice,
            boolean highlighted,
            String highlightedByEmail,
            boolean hidden,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            List<MentionResponse> mentions) {
        this.commentId = commentId;
        this.discussionId = discussionId;
        this.userId = userId;
        this.userFullName = userFullName;
        this.userEmail = userEmail;
        this.parentCommentId = parentCommentId;
        this.commentText = commentText;
        this.suggestion = suggestion;
        this.expertAdvice = expertAdvice;
        this.highlighted = highlighted;
        this.highlightedByEmail = highlightedByEmail;
        this.hidden = hidden;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.mentions = mentions != null ? new ArrayList<>(mentions) : new ArrayList<>();
    }

    public Long getCommentId() { return commentId; }
    public Long getDiscussionId() { return discussionId; }
    public Long getUserId() { return userId; }
    public String getUserFullName() { return userFullName; }
    public String getUserEmail() { return userEmail; }
    public Long getParentCommentId() { return parentCommentId; }
    public String getCommentText() { return commentText; }
    public boolean isSuggestion() { return suggestion; }
    public boolean isExpertAdvice() { return expertAdvice; }
    public boolean isHighlighted() { return highlighted; }
    public String getHighlightedByEmail() { return highlightedByEmail; }
    public boolean isHidden() { return hidden; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public List<MentionResponse> getMentions() { return mentions; }
    public void setMentions(List<MentionResponse> mentions) {
        this.mentions = mentions != null ? mentions : new ArrayList<>();
    }
    public List<DiscussionCommentResponse> getReplies() { return replies; }
    public void setReplies(List<DiscussionCommentResponse> replies) { this.replies = replies; }
}
