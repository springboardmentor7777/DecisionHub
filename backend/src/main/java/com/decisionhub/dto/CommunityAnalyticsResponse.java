package com.decisionhub.dto;

import java.time.LocalDate;
import java.util.List;

public class CommunityAnalyticsResponse {

    private Long communityId;
    private String communityName;
    private LocalDate startDate;
    private LocalDate endDate;
    private long memberCount;
    private long pendingJoinRequests;
    private long moderatorCount;
    private long decisionCount;
    private long openDecisionCount;
    private long discussionCount;
    private long commentCount;
    private long voteCount;
    private long pendingReportCount;
    private long inRangeDecisions;
    private long inRangeDiscussions;
    private long inRangeVotes;
    private long inRangeComments;
    private DiscussionAnalyticsResponse discussionAnalytics;
    private List<EngagementTrendPoint> engagementTrends;

    public CommunityAnalyticsResponse(
            Long communityId,
            String communityName,
            LocalDate startDate,
            LocalDate endDate,
            long memberCount,
            long pendingJoinRequests,
            long moderatorCount,
            long decisionCount,
            long openDecisionCount,
            long discussionCount,
            long commentCount,
            long voteCount,
            long pendingReportCount,
            long inRangeDecisions,
            long inRangeDiscussions,
            long inRangeVotes,
            long inRangeComments,
            DiscussionAnalyticsResponse discussionAnalytics,
            List<EngagementTrendPoint> engagementTrends) {
        this.communityId = communityId;
        this.communityName = communityName;
        this.startDate = startDate;
        this.endDate = endDate;
        this.memberCount = memberCount;
        this.pendingJoinRequests = pendingJoinRequests;
        this.moderatorCount = moderatorCount;
        this.decisionCount = decisionCount;
        this.openDecisionCount = openDecisionCount;
        this.discussionCount = discussionCount;
        this.commentCount = commentCount;
        this.voteCount = voteCount;
        this.pendingReportCount = pendingReportCount;
        this.inRangeDecisions = inRangeDecisions;
        this.inRangeDiscussions = inRangeDiscussions;
        this.inRangeVotes = inRangeVotes;
        this.inRangeComments = inRangeComments;
        this.discussionAnalytics = discussionAnalytics;
        this.engagementTrends = engagementTrends;
    }

    public Long getCommunityId() { return communityId; }
    public String getCommunityName() { return communityName; }
    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public long getMemberCount() { return memberCount; }
    public long getPendingJoinRequests() { return pendingJoinRequests; }
    public long getModeratorCount() { return moderatorCount; }
    public long getDecisionCount() { return decisionCount; }
    public long getOpenDecisionCount() { return openDecisionCount; }
    public long getDiscussionCount() { return discussionCount; }
    public long getCommentCount() { return commentCount; }
    public long getVoteCount() { return voteCount; }
    public long getPendingReportCount() { return pendingReportCount; }
    public long getInRangeDecisions() { return inRangeDecisions; }
    public long getInRangeDiscussions() { return inRangeDiscussions; }
    public long getInRangeVotes() { return inRangeVotes; }
    public long getInRangeComments() { return inRangeComments; }
    public DiscussionAnalyticsResponse getDiscussionAnalytics() { return discussionAnalytics; }
    public List<EngagementTrendPoint> getEngagementTrends() { return engagementTrends; }
}
