package com.decisionhub.dto;

import jakarta.validation.constraints.Size;
import java.util.List;

public class UpdateDiscussionRequest {

    @Size(max = 120, message = "Title must be at most 120 characters")
    private String title;

    @Size(max = 1000, message = "Body must be at most 1000 characters")
    private String body;

    @Size(max = 50, message = "Category must be at most 50 characters")
    private String category;

    private List<String> tags;
    private String discussionType;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags; }

    public String getDiscussionType() { return discussionType; }
    public void setDiscussionType(String discussionType) { this.discussionType = discussionType; }
}
