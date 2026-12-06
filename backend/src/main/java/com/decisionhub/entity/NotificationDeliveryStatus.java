package com.decisionhub.entity;

/**
 * Outbound delivery state for email and push channels.
 */
public enum NotificationDeliveryStatus {
    PENDING,
    SENT,
    FAILED,
    SKIPPED
}
