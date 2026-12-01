package com.decisionhub.dto;

public final class AnalyticsDtos {
    private AnalyticsDtos() {}

    public record AnalyticsSummary(
            long decisionBoards,
            long activeDecisionBoards,
            long polls,
            long activePolls,
            long votesReceived,
            long discussionComments,
            long communitiesOwned,
            long communitiesJoined) {}
}
