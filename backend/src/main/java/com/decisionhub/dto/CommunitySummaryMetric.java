package com.decisionhub.dto;

public class CommunitySummaryMetric {

    private Long communityId;
    private String communityName;
    private long memberCount;
    private long pendingJoinRequests;
    private long decisionCount;
    private long discussionCount;
    private long voteCount;

    public CommunitySummaryMetric(
            Long communityId,
            String communityName,
            long memberCount,
            long pendingJoinRequests,
            long decisionCount,
            long discussionCount,
            long voteCount) {
        this.communityId = communityId;
        this.communityName = communityName;
        this.memberCount = memberCount;
        this.pendingJoinRequests = pendingJoinRequests;
        this.decisionCount = decisionCount;
        this.discussionCount = discussionCount;
        this.voteCount = voteCount;
    }

    public Long getCommunityId() { return communityId; }
    public String getCommunityName() { return communityName; }
    public long getMemberCount() { return memberCount; }
    public long getPendingJoinRequests() { return pendingJoinRequests; }
    public long getDecisionCount() { return decisionCount; }
    public long getDiscussionCount() { return discussionCount; }
    public long getVoteCount() { return voteCount; }
}
