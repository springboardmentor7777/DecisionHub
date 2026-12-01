package com.decisionhub.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "comparison_criteria",
       uniqueConstraints = @UniqueConstraint(columnNames = {"session_id", "criterion_name"}))
public class ComparisonCriterion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "criterion_id")
    private Long criterionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ComparisonSession session;

    @Column(name = "criterion_name", nullable = false, length = 100)
    private String criterionName;

    @Column(nullable = false)
    private Integer weight = 1;

    @Column(name = "is_predefined")
    private Boolean isPredefined = false;

    @Column(name = "sort_order")
    private Integer sortOrder = 0;

    public ComparisonCriterion() {}

    public Long getCriterionId() { return criterionId; }
    public void setCriterionId(Long criterionId) { this.criterionId = criterionId; }

    public ComparisonSession getSession() { return session; }
    public void setSession(ComparisonSession session) { this.session = session; }

    public String getCriterionName() { return criterionName; }
    public void setCriterionName(String criterionName) { this.criterionName = criterionName; }

    public Integer getWeight() { return weight; }
    public void setWeight(Integer weight) { this.weight = weight; }

    public Boolean getIsPredefined() { return isPredefined; }
    public void setIsPredefined(Boolean isPredefined) { this.isPredefined = isPredefined; }

    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
}
