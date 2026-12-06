package com.decisionhub.dto;

public class HighlightDiscussionRequest {

    private boolean highlighted = true;
    private Boolean expertAdvice;

    public HighlightDiscussionRequest() {
    }

    public HighlightDiscussionRequest(boolean highlighted, Boolean expertAdvice) {
        this.highlighted = highlighted;
        this.expertAdvice = expertAdvice;
    }

    public boolean isHighlighted() { return highlighted; }
    public void setHighlighted(boolean highlighted) { this.highlighted = highlighted; }

    public Boolean getExpertAdvice() { return expertAdvice; }
    public void setExpertAdvice(Boolean expertAdvice) { this.expertAdvice = expertAdvice; }
}
