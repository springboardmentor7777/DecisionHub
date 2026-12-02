package com.decisionhub.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "decisions")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class Decision {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String title;

    private String description;
    
    @Column(name = "poll_type")
    private String pollType; // SINGLE_CHOICE, MULTIPLE_CHOICE, RATING_BASED

    private String status; // OPEN, CLOSED
    
    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "closes_at")
    private LocalDateTime closesAt;
}