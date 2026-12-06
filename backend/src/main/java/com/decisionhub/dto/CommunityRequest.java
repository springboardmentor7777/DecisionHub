
package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CommunityRequest {

    @NotBlank(message = "Community name is required")
    @Size(max = 150, message = "Community name cannot exceed 150 characters")
    private String communityName;

    private String description;

    @Size(max = 50, message = "Category cannot exceed 50 characters")
    private String category = "General";

    private Boolean requiresApproval = false;

    public CommunityRequest() {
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

    public Boolean getRequiresApproval() {
        return requiresApproval;
    }

    public void setRequiresApproval(Boolean requiresApproval) {
        this.requiresApproval = requiresApproval;
    }
}
