package com.decisionhub.entity;

import jakarta.persistence.*;
import lombok.*;
import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "community_members")
@IdClass(CommunityMember.CommunityMemberId.class)
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CommunityMember {

    @Id
    @Column(name = "community_id", nullable = false)
    private UUID communityId;

    @Id
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private String role = "MEMBER";

    @Column(name = "joined_at")
    private LocalDateTime joinedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityMemberId implements Serializable {
        private UUID communityId;
        private UUID userId;
    }
}