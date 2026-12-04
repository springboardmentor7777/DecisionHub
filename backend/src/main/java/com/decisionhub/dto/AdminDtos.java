package com.decisionhub.dto;

public final class AdminDtos {

    private AdminDtos() {}

    public record AdminDashboardSummary(
            long totalUsers,
            long totalAdmins,
            long totalModerators,
            long totalDecisionBoards,
            long totalCommunities,
            long totalPolls,
            long totalVotes
    ) {}
}