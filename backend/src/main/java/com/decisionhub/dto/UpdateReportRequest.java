package com.decisionhub.dto;

import jakarta.validation.constraints.NotBlank;

public class UpdateReportRequest {

    @NotBlank(message = "Status is required")
    private String status;

    private String resolutionNote;
    private Boolean hideTarget = false;

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getResolutionNote() { return resolutionNote; }
    public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }

    public Boolean getHideTarget() { return hideTarget; }
    public void setHideTarget(Boolean hideTarget) { this.hideTarget = hideTarget; }
}
