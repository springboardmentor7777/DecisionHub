package com.decisionhub.dto;

import java.time.LocalDateTime;
import java.util.List;

public class ComparisonSessionResponse {

    private Long sessionId;
    private String title;
    private String description;
    private String createdByEmail;
    private LocalDateTime createdAt;
    private List<ItemResponse> items;
    private List<CriterionResponse> criteria;
    private List<ScoreResponse> scores;

    public static class ItemResponse {
        private Long itemId;
        private String itemName;
        private String pros;
        private String cons;
        private Integer sortOrder;
        private Integer weightedTotal;  // calculated server-side
        private Integer rank;           // calculated server-side

        public Long getItemId() { return itemId; }
        public void setItemId(Long itemId) { this.itemId = itemId; }
        public String getItemName() { return itemName; }
        public void setItemName(String itemName) { this.itemName = itemName; }
        public String getPros() { return pros; }
        public void setPros(String pros) { this.pros = pros; }
        public String getCons() { return cons; }
        public void setCons(String cons) { this.cons = cons; }
        public Integer getSortOrder() { return sortOrder; }
        public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
        public Integer getWeightedTotal() { return weightedTotal; }
        public void setWeightedTotal(Integer weightedTotal) { this.weightedTotal = weightedTotal; }
        public Integer getRank() { return rank; }
        public void setRank(Integer rank) { this.rank = rank; }
    }

    public static class CriterionResponse {
        private Long criterionId;
        private String criterionName;
        private Integer weight;
        private Boolean isPredefined;
        private Integer sortOrder;

        public Long getCriterionId() { return criterionId; }
        public void setCriterionId(Long criterionId) { this.criterionId = criterionId; }
        public String getCriterionName() { return criterionName; }
        public void setCriterionName(String criterionName) { this.criterionName = criterionName; }
        public Integer getWeight() { return weight; }
        public void setWeight(Integer weight) { this.weight = weight; }
        public Boolean getIsPredefined() { return isPredefined; }
        public void setIsPredefined(Boolean isPredefined) { this.isPredefined = isPredefined; }
        public Integer getSortOrder() { return sortOrder; }
        public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    }

    public static class ScoreResponse {
        private Long scoreId;
        private Long itemId;
        private Long criterionId;
        private Integer score;

        public Long getScoreId() { return scoreId; }
        public void setScoreId(Long scoreId) { this.scoreId = scoreId; }
        public Long getItemId() { return itemId; }
        public void setItemId(Long itemId) { this.itemId = itemId; }
        public Long getCriterionId() { return criterionId; }
        public void setCriterionId(Long criterionId) { this.criterionId = criterionId; }
        public Integer getScore() { return score; }
        public void setScore(Integer score) { this.score = score; }
    }

    // Getters and setters
    public Long getSessionId() { return sessionId; }
    public void setSessionId(Long sessionId) { this.sessionId = sessionId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getCreatedByEmail() { return createdByEmail; }
    public void setCreatedByEmail(String createdByEmail) { this.createdByEmail = createdByEmail; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public List<ItemResponse> getItems() { return items; }
    public void setItems(List<ItemResponse> items) { this.items = items; }
    public List<CriterionResponse> getCriteria() { return criteria; }
    public void setCriteria(List<CriterionResponse> criteria) { this.criteria = criteria; }
    public List<ScoreResponse> getScores() { return scores; }
    public void setScores(List<ScoreResponse> scores) { this.scores = scores; }
}
