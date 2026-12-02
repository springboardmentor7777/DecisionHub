package com.decisionhub.entity;

import jakarta.persistence.*;

/** How one option scores on one criterion, on a 1-10 scale. */
@Entity
@Table(name = "option_ratings", uniqueConstraints = @UniqueConstraint(
        name = "uk_rating_option_criterion", columnNames = {"option_id", "criterion_id"}))
public class OptionRating {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "option_id", nullable = false)
    private DecisionOption option;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "criterion_id", nullable = false)
    private ComparisonCriterion criterion;

    @Column(name = "rating_value", nullable = false)
    private int value;

    protected OptionRating() {}

    public OptionRating(DecisionOption option, ComparisonCriterion criterion, int value) {
        this.option = option;
        this.criterion = criterion;
        this.value = value;
    }

    public Long getId() { return id; }
    public DecisionOption getOption() { return option; }
    public ComparisonCriterion getCriterion() { return criterion; }
    public int getValue() { return value; }
    public void setValue(int value) { this.value = value; }
}
