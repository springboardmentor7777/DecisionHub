package com.decisionhub.dto;

import java.time.LocalDateTime;

public class CommunityMemberResponse {
    private Long userId;
    private String fullName;
    private String email;
    private String role;
    private String status;
    private LocalDateTime joinedAt;
    private String reviewedByEmail;
    private LocalDateTime reviewedAt;

    public CommunityMemberResponse(Long userId, String fullName, String email) {
        this(userId, fullName, email, "MEMBER", "APPROVED", null, null, null);
    }

    public CommunityMemberResponse(
            Long userId,
            String fullName,
            String email,
            String role,
            String status,
            LocalDateTime joinedAt,
            String reviewedByEmail,
            LocalDateTime reviewedAt) {
        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.status = status;
        this.joinedAt = joinedAt;
        this.reviewedByEmail = reviewedByEmail;
        this.reviewedAt = reviewedAt;
    }

    public Long getUserId() { return userId; }
    public String getFullName() { return fullName; }
    public String getEmail() { return email; }
    public String getRole() { return role; }
    public String getStatus() { return status; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public String getReviewedByEmail() { return reviewedByEmail; }
    public LocalDateTime getReviewedAt() { return reviewedAt; }
}
