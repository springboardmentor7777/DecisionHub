package com.decisionhub.dto;

public class MentionResponse {

    private Long userId;
    private String fullName;
    private String role;

    public MentionResponse() {
    }

    public MentionResponse(Long userId, String fullName, String role) {
        this.userId = userId;
        this.fullName = fullName;
        this.role = role;
    }

    public Long getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getRole() {
        return role;
    }
}
