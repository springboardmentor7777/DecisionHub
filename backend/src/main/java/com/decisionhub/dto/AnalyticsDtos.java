
package com.decisionhub.dto;

import java.time.YearMonth;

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

    public record DecisionTrend(
            YearMonth month,
            long decisionCount) {}
}
