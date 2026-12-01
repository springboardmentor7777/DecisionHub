package com.decisionhub.dto;

import java.util.List;
import java.util.Map;

public class VoteResultsResponse {

    private Long decisionId;
    private String title;
    private String pollType;
    private String visibility;
    private long totalVotes;

    // For SINGLE_CHOICE / MULTIPLE_CHOICE
    private List<OptionResult> optionResults;

    // For RATING polls
    private Double averageRating;
    private Map<Integer, Long> ratingDistribution;  // star → count

    public static class OptionResult {
        private Long optionId;
        private String optionText;
        private long voteCount;
        private double percentage;

        public Long getOptionId() { return optionId; }
        public void setOptionId(Long optionId) { this.optionId = optionId; }
        public String getOptionText() { return optionText; }
        public void setOptionText(String optionText) { this.optionText = optionText; }
        public long getVoteCount() { return voteCount; }
        public void setVoteCount(long voteCount) { this.voteCount = voteCount; }
        public double getPercentage() { return percentage; }
        public void setPercentage(double percentage) { this.percentage = percentage; }
    }

    public Long getDecisionId() { return decisionId; }
    public void setDecisionId(Long decisionId) { this.decisionId = decisionId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getPollType() { return pollType; }
    public void setPollType(String pollType) { this.pollType = pollType; }
    public String getVisibility() { return visibility; }
    public void setVisibility(String visibility) { this.visibility = visibility; }
    public long getTotalVotes() { return totalVotes; }
    public void setTotalVotes(long totalVotes) { this.totalVotes = totalVotes; }
    public List<OptionResult> getOptionResults() { return optionResults; }
    public void setOptionResults(List<OptionResult> optionResults) { this.optionResults = optionResults; }
    public Double getAverageRating() { return averageRating; }
    public void setAverageRating(Double averageRating) { this.averageRating = averageRating; }
    public Map<Integer, Long> getRatingDistribution() { return ratingDistribution; }
    public void setRatingDistribution(Map<Integer, Long> ratingDistribution) { this.ratingDistribution = ratingDistribution; }
}
