package com.decisionhub.dto;

import java.time.LocalDate;
import java.util.Map;

public class DiscussionAnalyticsResponse {

    private Long communityId;
    private LocalDate startDate;
    private LocalDate endDate;
    private long totalDiscussions;
    private Map<String, Long> countByType;
    private long totalReplies;
    private long suggestionComments;
    private long expertAdviceDiscussions;
    private long expertAdviceComments;
    private long highlightedDiscussions;
    private long highlightedComments;
    private long lockedDiscussions;
    private double averageRepliesPerDiscussion;

    public DiscussionAnalyticsResponse(
            Long communityId,
            LocalDate startDate,
            LocalDate endDate,
            long totalDiscussions,
            Map<String, Long> countByType,
            long totalReplies,
            long suggestionComments,
            long expertAdviceDiscussions,
            long expertAdviceComments,
            long highlightedDiscussions,
            long highlightedComments,
            long lockedDiscussions,
            double averageRepliesPerDiscussion) {
        this.communityId = communityId;
        this.startDate = startDate;
        this.endDate = endDate;
        this.totalDiscussions = totalDiscussions;
        this.countByType = countByType;
        this.totalReplies = totalReplies;
        this.suggestionComments = suggestionComments;
        this.expertAdviceDiscussions = expertAdviceDiscussions;
        this.expertAdviceComments = expertAdviceComments;
        this.highlightedDiscussions = highlightedDiscussions;
        this.highlightedComments = highlightedComments;
        this.lockedDiscussions = lockedDiscussions;
        this.averageRepliesPerDiscussion = averageRepliesPerDiscussion;
    }

    public Long getCommunityId() { return communityId; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public long getTotalDiscussions() { return totalDiscussions; }
    public Map<String, Long> getCountByType() { return countByType; }
    public long getTotalReplies() { return totalReplies; }
    public long getSuggestionComments() { return suggestionComments; }
    public long getExpertAdviceDiscussions() { return expertAdviceDiscussions; }
    public long getExpertAdviceComments() { return expertAdviceComments; }
    public long getHighlightedDiscussions() { return highlightedDiscussions; }
    public long getHighlightedComments() { return highlightedComments; }
    public long getLockedDiscussions() { return lockedDiscussions; }
    public double getAverageRepliesPerDiscussion() { return averageRepliesPerDiscussion; }
}
