package com.decisionhub.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public class ComparisonSessionRequest {

    @NotBlank(message = "Title is required")
    @Size(max = 200)
    private String title;

    @Size(max = 1000)
    private String description;

    @NotEmpty(message = "At least 2 items are required")
    @Valid
    private List<ItemRequest> items;

    @NotEmpty(message = "At least 1 criterion is required")
    @Valid
    private List<CriterionRequest> criteria;

    public static class ItemRequest {
        @NotBlank(message = "Item name is required")
        @Size(max = 255)
        private String itemName;
        private String pros;
        private String cons;
        private Integer sortOrder = 0;

        public String getItemName() { return itemName; }
        public void setItemName(String itemName) { this.itemName = itemName; }
        public String getPros() { return pros; }
        public void setPros(String pros) { this.pros = pros; }
        public String getCons() { return cons; }
        public void setCons(String cons) { this.cons = cons; }
        public Integer getSortOrder() { return sortOrder; }
        public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    }

    public static class CriterionRequest {
        @NotBlank(message = "Criterion name is required")
        @Size(max = 100)
        private String criterionName;
        private Integer weight = 1;
        private Boolean isPredefined = false;
        private Integer sortOrder = 0;

        public String getCriterionName() { return criterionName; }
        public void setCriterionName(String criterionName) { this.criterionName = criterionName; }
        public Integer getWeight() { return weight; }
        public void setWeight(Integer weight) { this.weight = weight; }
        public Boolean getIsPredefined() { return isPredefined; }
        public void setIsPredefined(Boolean isPredefined) { this.isPredefined = isPredefined; }
        public Integer getSortOrder() { return sortOrder; }
        public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }
    }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public List<ItemRequest> getItems() { return items; }
    public void setItems(List<ItemRequest> items) { this.items = items; }
    public List<CriterionRequest> getCriteria() { return criteria; }
    public void setCriteria(List<CriterionRequest> criteria) { this.criteria = criteria; }
}
