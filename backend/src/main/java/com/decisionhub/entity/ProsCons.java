package com.decisionhub.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity @Table(name = "pros_cons")
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class ProsCons {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @ManyToOne @JoinColumn(name = "option_id", nullable = false)
    private Option option;
    @Column(nullable = false)
    private String type; // PRO or CON
    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;
    @Column(name = "created_by")
    private UUID createdBy;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}