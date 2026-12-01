package com.decisionhub.dto;

import com.decisionhub.entity.UserNotification;

import java.time.LocalDateTime;
import java.util.List;

public final class NotificationDtos {
    private NotificationDtos() {}

    public record NotificationResponse(
            Long id,
            String title,
            String message,
            String type,
            boolean read,
            LocalDateTime createdAt) {
        public static NotificationResponse from(UserNotification notification) {
            return new NotificationResponse(
                    notification.getId(),
                    notification.getTitle(),
                    notification.getMessage(),
                    notification.getType(),
                    notification.isRead(),
                    notification.getCreatedAt());
        }
    }

    public record NotificationListResponse(
            List<NotificationResponse> notifications,
            long unreadCount) {}
}
