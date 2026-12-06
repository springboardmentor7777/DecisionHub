package com.decisionhub.dto;

import java.time.LocalDateTime;
import java.util.List;

public class DiscussionResponse {

    private Long id;
    private String title;
    private String body;
    private String category;
    private List<String> tags;
    private Integer replies;
    private LocalDateTime createdAt;
    private String createdByEmail;
    private Long communityId;
    private boolean isHidden;
    private String discussionType;
    private boolean isLocked;
    private String lockedByEmail;
    private LocalDateTime lockedAt;
    private boolean isHighlighted;
    private String highlightedByEmail;
    private boolean isExpertAdvice;
    private LocalDateTime updatedAt;

    public DiscussionResponse() {}

    public DiscussionResponse(Long id, String title, String body, String category,
                               List<String> tags, Integer replies,
                               LocalDateTime createdAt, String createdByEmail) {
        this(id, title, body, category, tags, replies, createdAt, createdByEmail, null, false);
    }

    public DiscussionResponse(Long id, String title, String body, String category,
                               List<String> tags, Integer replies,
                               LocalDateTime createdAt, String createdByEmail,
                               Long communityId, boolean isHidden) {
        this(id, title, body, category, tags, replies, createdAt, createdByEmail, communityId, isHidden,
                "DISCUSSION", false, null, null, false, null, false, null);
    }

    public DiscussionResponse(Long id, String title, String body, String category,
                               List<String> tags, Integer replies,
                               LocalDateTime createdAt, String createdByEmail,
                               Long communityId, boolean isHidden,
                               String discussionType, boolean isLocked,
                               String lockedByEmail, LocalDateTime lockedAt,
                               boolean isHighlighted, String highlightedByEmail,
                               boolean isExpertAdvice, LocalDateTime updatedAt) {
        this.id = id;
        this.title = title;
        this.body = body;
        this.category = category;
        this.tags = tags;
        this.replies = replies;
        this.createdAt = createdAt;
        this.createdByEmail = createdByEmail;
        this.communityId = communityId;
        this.isHidden = isHidden;
        this.discussionType = discussionType;
        this.isLocked = isLocked;
        this.lockedByEmail = lockedByEmail;
        this.lockedAt = lockedAt;
        this.isHighlighted = isHighlighted;
        this.highlightedByEmail = highlightedByEmail;
        this.isExpertAdvice = isExpertAdvice;
        this.updatedAt = updatedAt;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getCategory() { return category; }
    public List<String> getTags() { return tags; }
    public Integer getReplies() { return replies; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getCreatedByEmail() { return createdByEmail; }
    public Long getCommunityId() { return communityId; }
    public boolean isHidden() { return isHidden; }
    public String getDiscussionType() { return discussionType; }
    public boolean isLocked() { return isLocked; }
    public String getLockedByEmail() { return lockedByEmail; }
    public LocalDateTime getLockedAt() { return lockedAt; }
    public boolean isHighlighted() { return isHighlighted; }
    public String getHighlightedByEmail() { return highlightedByEmail; }
    public boolean isExpertAdvice() { return isExpertAdvice; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
