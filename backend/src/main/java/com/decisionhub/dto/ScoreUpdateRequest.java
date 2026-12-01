package com.decisionhub.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public class ScoreUpdateRequest {

    @NotNull(message = "Item ID is required")
    private Long itemId;

    @NotNull(message = "Criterion ID is required")
    private Long criterionId;

    @NotNull(message = "Score is required")
    @Min(value = 0, message = "Score must be 0–5")
    @Max(value = 5, message = "Score must be 0–5")
    private Integer score;

    public Long getItemId() { return itemId; }
    public void setItemId(Long itemId) { this.itemId = itemId; }
    public Long getCriterionId() { return criterionId; }
    public void setCriterionId(Long criterionId) { this.criterionId = criterionId; }
    public Integer getScore() { return score; }
    public void setScore(Integer score) { this.score = score; }
}
