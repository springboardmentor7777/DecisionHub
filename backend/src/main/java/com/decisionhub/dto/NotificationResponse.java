package com.decisionhub.dto;

import java.time.LocalDateTime;

public class NotificationResponse {

    private Long notificationId;
    private String message;
    private Boolean isRead;
    private LocalDateTime createdAt;
    private String eventType;
    private String referenceType;
    private Long referenceId;
    private String emailStatus;
    private String pushStatus;
    private LocalDateTime deliveredAt;

    public NotificationResponse() {}

    public NotificationResponse(Long notificationId, String message,
                                Boolean isRead, LocalDateTime createdAt) {
        this(notificationId, message, isRead, createdAt, "GENERAL", null, null, "SKIPPED", "SKIPPED", null);
    }

    public NotificationResponse(Long notificationId, String message,
                                Boolean isRead, LocalDateTime createdAt,
                                String eventType, String referenceType, Long referenceId,
                                String emailStatus, String pushStatus, LocalDateTime deliveredAt) {
        this.notificationId = notificationId;
        this.message = message;
        this.isRead = isRead;
        this.createdAt = createdAt;
        this.eventType = eventType;
        this.referenceType = referenceType;
        this.referenceId = referenceId;
        this.emailStatus = emailStatus;
        this.pushStatus = pushStatus;
        this.deliveredAt = deliveredAt;
    }

    public Long getNotificationId() { return notificationId; }
    public void setNotificationId(Long notificationId) { this.notificationId = notificationId; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public Boolean getIsRead() { return isRead; }
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }

    public String getReferenceType() { return referenceType; }
    public void setReferenceType(String referenceType) { this.referenceType = referenceType; }

    public Long getReferenceId() { return referenceId; }
    public void setReferenceId(Long referenceId) { this.referenceId = referenceId; }

    public String getEmailStatus() { return emailStatus; }
    public void setEmailStatus(String emailStatus) { this.emailStatus = emailStatus; }

    public String getPushStatus() { return pushStatus; }
    public void setPushStatus(String pushStatus) { this.pushStatus = pushStatus; }

    public LocalDateTime getDeliveredAt() { return deliveredAt; }
    public void setDeliveredAt(LocalDateTime deliveredAt) { this.deliveredAt = deliveredAt; }
}
