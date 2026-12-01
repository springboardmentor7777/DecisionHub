package com.decisionhub.dto;

import com.decisionhub.entity.PollType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class ReportDtos {
    private ReportDtos() {}

    public record DecisionReport(
            Long decisionId,
            String title,
            String description,
            String category,
            String visibility,
            String status,
            LocalDateTime generatedAt,
            int optionCount,
            int pollCount,
            long totalVotes,
            long discussionComments,
            List<PollReport> polls) {}

    public record PollReport(
            Long pollId,
            String question,
            PollType type,
            boolean active,
            long totalVotes,
            BigDecimal averageRating,
            List<PollOptionReport> options) {}

    public record PollOptionReport(
            Long optionId,
            String label,
            long votes,
            BigDecimal percentage) {}
}
