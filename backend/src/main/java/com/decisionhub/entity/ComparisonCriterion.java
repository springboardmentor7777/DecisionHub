package com.decisionhub.entity;

import jakarta.persistence.*;
import java.time.Instant;

/** A factor used to compare the options of one board, with an importance weight (1-10). */
@Entity
@Table(name = "comparison_criteria", uniqueConstraints = @UniqueConstraint(
        name = "uk_criterion_board_name", columnNames = {"board_id", "name"}))
public class ComparisonCriterion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "board_id", nullable = false)
    private DecisionBoard board;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false)
    private int weight;

    @Enumerated(EnumType.STRING)
    @Column(name = "criterion_type", nullable = false, length = 20)
    private CriterionType type;

    @Column(nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected ComparisonCriterion() {}

    public ComparisonCriterion(DecisionBoard board, String name, int weight, CriterionType type) {
        this.board = board;
        this.name = name;
        this.weight = weight;
        this.type = type;
    }

    public void update(String name, int weight, CriterionType type) {
        this.name = name;
        this.weight = weight;
        this.type = type;
    }

    public Long getId() { return id; }
    public DecisionBoard getBoard() { return board; }
    public String getName() { return name; }
    public int getWeight() { return weight; }
    public CriterionType getType() { return type; }
    public Instant getCreatedAt() { return createdAt; }
}
