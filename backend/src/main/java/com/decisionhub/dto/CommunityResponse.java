
package com.decisionhub.dto;

import java.time.LocalDateTime;

public class CommunityResponse {

    private Long communityId;
    private String communityName;
    private String description;
    private String category;
    private String createdByEmail;
    private LocalDateTime createdAt;
    private boolean requiresApproval;

    public CommunityResponse() {
    }

    public CommunityResponse(Long communityId, String communityName,
                             String description, String category,
                             String createdByEmail, LocalDateTime createdAt) {
        this(communityId, communityName, description, category, createdByEmail, createdAt, false);
    }

    public CommunityResponse(Long communityId, String communityName,
                             String description, String category,
                             String createdByEmail, LocalDateTime createdAt,
                             boolean requiresApproval) {
        this.communityId = communityId;
        this.communityName = communityName;
        this.description = description;
        this.category = category;
        this.createdByEmail = createdByEmail;
        this.createdAt = createdAt;
        this.requiresApproval = requiresApproval;
    }

    public Long getCommunityId() {
        return communityId;
    }

    public void setCommunityId(Long communityId) {
        this.communityId = communityId;
    }

    public String getCommunityName() {
        return communityName;
    }

    public void setCommunityName(String communityName) {
        this.communityName = communityName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getCreatedByEmail() {
        return createdByEmail;
    }

    public void setCreatedByEmail(String createdByEmail) {
        this.createdByEmail = createdByEmail;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public boolean isRequiresApproval() {
        return requiresApproval;
    }

    public void setRequiresApproval(boolean requiresApproval) {
        this.requiresApproval = requiresApproval;
    }
}
