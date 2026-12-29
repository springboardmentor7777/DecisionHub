package com.decisionhub.dto;

import com.decisionhub.entity.Notification;

import java.time.LocalDateTime;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        String message,
        boolean isRead,
        LocalDateTime createdAt,
        LocalDateTime readAt,
        String type,
        UUID relatedEntityId
) {

    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getMessage(),
                notification.isRead(),
                notification.getCreatedAt(), notification.getReadAt(),
                notification.getType(), notification.getRelatedEntityId()
        );
    }
}