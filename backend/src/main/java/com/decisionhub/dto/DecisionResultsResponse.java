package com.decisionhub.dto;

import java.util.List;

public class DecisionResultsResponse {
    private Long decisionId;
    private String pollType;
    private long totalVotes;
    private Double averageRating;
    private long ratingCount;
    private List<OptionResult> options;

    public DecisionResultsResponse(Long decisionId, String pollType, long totalVotes,
                                   Double averageRating, long ratingCount, List<OptionResult> options) {
        this.decisionId = decisionId;
        this.pollType = pollType;
        this.totalVotes = totalVotes;
        this.averageRating = averageRating;
        this.ratingCount = ratingCount;
        this.options = options;
    }

    public Long getDecisionId() { return decisionId; }
    public String getPollType() { return pollType; }
    public long getTotalVotes() { return totalVotes; }
    public Double getAverageRating() { return averageRating; }
    public long getRatingCount() { return ratingCount; }
    public List<OptionResult> getOptions() { return options; }

    public static class OptionResult {
        private Long optionId;
        private String optionText;
        private long voteCount;
        private double percentage;
        private int rank;

        public OptionResult(Long optionId, String optionText, long voteCount, double percentage, int rank) {
            this.optionId = optionId;
            this.optionText = optionText;
            this.voteCount = voteCount;
            this.percentage = percentage;
            this.rank = rank;
        }

        public Long getOptionId() { return optionId; }
        public String getOptionText() { return optionText; }
        public long getVoteCount() { return voteCount; }
        public double getPercentage() { return percentage; }
        public int getRank() { return rank; }
    }
}
