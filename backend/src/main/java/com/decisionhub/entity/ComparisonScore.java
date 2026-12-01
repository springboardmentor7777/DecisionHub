package com.decisionhub.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "comparison_scores",
       uniqueConstraints = @UniqueConstraint(columnNames = {"item_id", "criterion_id"}))
public class ComparisonScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "score_id")
    private Long scoreId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ComparisonSession session;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "item_id", nullable = false)
    private ComparisonItem item;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "criterion_id", nullable = false)
    private ComparisonCriterion criterion;

    @Column(nullable = false)
    private Integer score = 0;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public ComparisonScore() {}

    public Long getScoreId() { return scoreId; }
    public void setScoreId(Long scoreId) { this.scoreId = scoreId; }

    public ComparisonSession getSession() { return session; }
    public void setSession(ComparisonSession session) { this.session = session; }

    public ComparisonItem getItem() { return item; }
    public void setItem(ComparisonItem item) { this.item = item; }

    public ComparisonCriterion getCriterion() { return criterion; }
    public void setCriterion(ComparisonCriterion criterion) { this.criterion = criterion; }

    public Integer getScore() { return score; }
    public void setScore(Integer score) { this.score = score; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
