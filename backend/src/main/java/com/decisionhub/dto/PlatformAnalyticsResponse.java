package com.decisionhub.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public class PlatformAnalyticsResponse {

    private LocalDate startDate;
    private LocalDate endDate;
    private long totalUsers;
    private long activeUsers;
    private long totalCommunities;
    private long totalDecisions;
    private long openDecisions;
    private long totalDiscussions;
    private long totalVotes;
    private long totalComments;
    private long pendingReports;
    private long inRangeRegistrations;
    private long inRangeDecisions;
    private long inRangeDiscussions;
    private long inRangeVotes;
    private long inRangeComments;
    private Map<String, Long> usersByRole;
    private List<DailyCountPoint> userRegistrationTrends;
    private List<EngagementTrendPoint> engagementTrends;
    private DiscussionAnalyticsResponse discussionAnalytics;

    public PlatformAnalyticsResponse(
            LocalDate startDate,
            LocalDate endDate,
            long totalUsers,
            long activeUsers,
            long totalCommunities,
            long totalDecisions,
            long openDecisions,
            long totalDiscussions,
            long totalVotes,
            long totalComments,
            long pendingReports,
            long inRangeRegistrations,
            long inRangeDecisions,
            long inRangeDiscussions,
            long inRangeVotes,
            long inRangeComments,
            Map<String, Long> usersByRole,
            List<DailyCountPoint> userRegistrationTrends,
            List<EngagementTrendPoint> engagementTrends,
            DiscussionAnalyticsResponse discussionAnalytics) {
        this.startDate = startDate;
        this.endDate = endDate;
        this.totalUsers = totalUsers;
        this.activeUsers = activeUsers;
        this.totalCommunities = totalCommunities;
        this.totalDecisions = totalDecisions;
        this.openDecisions = openDecisions;
        this.totalDiscussions = totalDiscussions;
        this.totalVotes = totalVotes;
        this.totalComments = totalComments;
        this.pendingReports = pendingReports;
        this.inRangeRegistrations = inRangeRegistrations;
        this.inRangeDecisions = inRangeDecisions;
        this.inRangeDiscussions = inRangeDiscussions;
        this.inRangeVotes = inRangeVotes;
        this.inRangeComments = inRangeComments;
        this.usersByRole = usersByRole;
        this.userRegistrationTrends = userRegistrationTrends;
        this.engagementTrends = engagementTrends;
        this.discussionAnalytics = discussionAnalytics;
    }

    public LocalDate getStartDate() { return startDate; }
    public LocalDate getEndDate() { return endDate; }
    public long getTotalUsers() { return totalUsers; }
    public long getActiveUsers() { return activeUsers; }
    public long getTotalCommunities() { return totalCommunities; }
    public long getTotalDecisions() { return totalDecisions; }
    public long getOpenDecisions() { return openDecisions; }
    public long getTotalDiscussions() { return totalDiscussions; }
    public long getTotalVotes() { return totalVotes; }
    public long getTotalComments() { return totalComments; }
    public long getPendingReports() { return pendingReports; }
    public long getInRangeRegistrations() { return inRangeRegistrations; }
    public long getInRangeDecisions() { return inRangeDecisions; }
    public long getInRangeDiscussions() { return inRangeDiscussions; }
    public long getInRangeVotes() { return inRangeVotes; }
    public long getInRangeComments() { return inRangeComments; }
    public Map<String, Long> getUsersByRole() { return usersByRole; }
    public List<DailyCountPoint> getUserRegistrationTrends() { return userRegistrationTrends; }
    public List<EngagementTrendPoint> getEngagementTrends() { return engagementTrends; }
    public DiscussionAnalyticsResponse getDiscussionAnalytics() { return discussionAnalytics; }
}
