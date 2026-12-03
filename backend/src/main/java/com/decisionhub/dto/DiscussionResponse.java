package com.decisionhub.dto;

import java.time.LocalDateTime;
import java.util.List;

public class DiscussionResponse {

    private Long id;
    private String title;
    private String body;
    private String category;
    private List<String> tags;
    private Integer replies;
    private LocalDateTime createdAt;
    private String createdByEmail;

    public DiscussionResponse() {}

    public DiscussionResponse(Long id, String title, String body, String category,
                               List<String> tags, Integer replies,
                               LocalDateTime createdAt, String createdByEmail) {
        this.id = id;
        this.title = title;
        this.body = body;
        this.category = category;
        this.tags = tags;
        this.replies = replies;
        this.createdAt = createdAt;
        this.createdByEmail = createdByEmail;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getCategory() { return category; }
    public List<String> getTags() { return tags; }
    public Integer getReplies() { return replies; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getCreatedByEmail() { return createdByEmail; }
}
