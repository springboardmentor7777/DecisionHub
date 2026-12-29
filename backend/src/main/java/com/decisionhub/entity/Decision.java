package com.decisionhub.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "decisions")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Decision {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String title;

    private String description;

    @Builder.Default
    @Column(name = "poll_type")
    private String pollType = "SINGLE_CHOICE";

    private String status;

    @Builder.Default
    @Column(nullable = false, length = 20)
    private String visibility = "PRIVATE";

    @Builder.Default
    @Column(name = "is_anonymous", nullable = false)
    private boolean anonymous = false;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "community_id")
    private UUID communityId;

    @Column(name = "closes_at")
    private LocalDateTime closesAt;
    
    @Column(nullable = false)
    private boolean locked = false;
}