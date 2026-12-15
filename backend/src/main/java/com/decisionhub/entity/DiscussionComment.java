package com.decisionhub.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "discussion_comments")
public class DiscussionComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "comment_id")
    private Long commentId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "discussion_id", nullable = false)
    private Discussion discussion;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_comment_id")
    private DiscussionComment parentComment;

    @Column(name = "comment_text", nullable = false, columnDefinition = "TEXT")
    private String commentText;

    @Column(name = "is_suggestion", nullable = false)
    private boolean isSuggestion = false;

    @Column(name = "is_expert_advice", nullable = false)
    private boolean isExpertAdvice = false;

    @Column(name = "is_highlighted", nullable = false)
    private boolean isHighlighted = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "highlighted_by")
    private User highlightedBy;

    @Column(name = "is_hidden", nullable = false)
    private boolean isHidden = false;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "comment", cascade = CascadeType.REMOVE, orphanRemoval = true)
    private List<DiscussionCommentMention> mentions = new ArrayList<>();

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    public Long getCommentId() { return commentId; }
    public void setCommentId(Long commentId) { this.commentId = commentId; }

    public Discussion getDiscussion() { return discussion; }
    public void setDiscussion(Discussion discussion) { this.discussion = discussion; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public DiscussionComment getParentComment() { return parentComment; }
    public void setParentComment(DiscussionComment parentComment) { this.parentComment = parentComment; }

    public String getCommentText() { return commentText; }
    public void setCommentText(String commentText) { this.commentText = commentText; }

    public boolean isSuggestion() { return isSuggestion; }
    public void setSuggestion(boolean suggestion) { isSuggestion = suggestion; }

    public boolean isExpertAdvice() { return isExpertAdvice; }
    public void setExpertAdvice(boolean expertAdvice) { isExpertAdvice = expertAdvice; }

    public boolean isHighlighted() { return isHighlighted; }
    public void setHighlighted(boolean highlighted) { isHighlighted = highlighted; }

    public User getHighlightedBy() { return highlightedBy; }
    public void setHighlightedBy(User highlightedBy) { this.highlightedBy = highlightedBy; }

    public boolean isHidden() { return isHidden; }
    public void setHidden(boolean hidden) { isHidden = hidden; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public List<DiscussionCommentMention> getMentions() { return mentions; }
    public void setMentions(List<DiscussionCommentMention> mentions) { this.mentions = mentions; }
}
