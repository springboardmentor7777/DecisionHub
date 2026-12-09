package com.decisionhub.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * A user's report of a comment or public board for moderators to review.
 *
 * The target is stored as a plain id plus a text snapshot (no foreign key) so the report can still be
 * read after a moderator removes the content it refers to.
 */
@Entity
@Table(name = "content_reports",
        uniqueConstraints = @UniqueConstraint(name = "uk_report_once_per_user",
                columnNames = {"reporter_id", "target_type", "target_id"}))
public class ContentReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reporter_id", nullable = false)
    private AppUser reporter;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 20)
    private ReportTargetType targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "board_id")
    private Long boardId;

    @Column(length = 300)
    private String targetSummary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ReportReason reason;

    @Column(length = 1000)
    private String details;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ReportStatus status = ReportStatus.PENDING;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(length = 254)
    private String reviewedBy;

    private Instant reviewedAt;

    @Column(length = 500)
    private String reviewNote;

    protected ContentReport() {}

    public ContentReport(AppUser reporter, ReportTargetType targetType, Long targetId, Long boardId,
                         String targetSummary, ReportReason reason, String details) {
        this.reporter = reporter;
        this.targetType = targetType;
        this.targetId = targetId;
        this.boardId = boardId;
        this.targetSummary = targetSummary;
        this.reason = reason;
        this.details = details;
    }

    public void review(ReportStatus decision, String reviewerEmail, String note) {
        this.status = decision;
        this.reviewedBy = reviewerEmail;
        this.reviewedAt = Instant.now();
        this.reviewNote = note;
    }

    public Long getId() { return id; }
    public AppUser getReporter() { return reporter; }
    public ReportTargetType getTargetType() { return targetType; }
    public Long getTargetId() { return targetId; }
    public Long getBoardId() { return boardId; }
    public String getTargetSummary() { return targetSummary; }
    public ReportReason getReason() { return reason; }
    public String getDetails() { return details; }
    public ReportStatus getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public String getReviewedBy() { return reviewedBy; }
    public Instant getReviewedAt() { return reviewedAt; }
    public String getReviewNote() { return reviewNote; }
}
