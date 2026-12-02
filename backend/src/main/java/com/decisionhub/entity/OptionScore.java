package com.decisionhub.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "option_scores")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class OptionScore {

    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "option_id", nullable = false)
    private Option option;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "factor_id", nullable = false)
    private ComparisonFactor factor;

    @Column(nullable = false)
    private Integer score;
}