package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public class DiscussionRequest {

    @NotBlank(message = "Title is required")
    @Size(max = 120, message = "Title must be at most 120 characters")
    private String title;

    @NotBlank(message = "Body is required")
    @Size(max = 1000, message = "Body must be at most 1000 characters")
    private String body;

    @NotBlank(message = "Category is required")
    private String category;

    private List<String> tags; // up to 5 tags
    private Long communityId;
    private String discussionType = "DISCUSSION";
    private Boolean expertAdvice = false;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags; }
    public Long getCommunityId() { return communityId; }
    public void setCommunityId(Long communityId) { this.communityId = communityId; }
    public String getDiscussionType() { return discussionType; }
    public void setDiscussionType(String discussionType) { this.discussionType = discussionType; }
    public Boolean getExpertAdvice() { return expertAdvice; }
    public void setExpertAdvice(Boolean expertAdvice) { this.expertAdvice = expertAdvice; }
}
