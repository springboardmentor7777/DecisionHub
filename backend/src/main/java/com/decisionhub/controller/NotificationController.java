package com.decisionhub.controller;

import com.decisionhub.dto.NotificationResponse;
import com.decisionhub.entity.Notification;
import com.decisionhub.entity.NotificationDelivery;
import com.decisionhub.repository.NotificationDeliveryRepository;
import com.decisionhub.service.NotificationService;
import com.decisionhub.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.Nullable;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final UserService userService;
    @Nullable
    private final NotificationDeliveryRepository notificationDeliveryRepository;

    public NotificationController(NotificationService notificationService,
                                  UserService userService) {
        this(notificationService, userService, null);
    }

    @Autowired
    public NotificationController(NotificationService notificationService,
                                  UserService userService,
                                  @Nullable NotificationDeliveryRepository notificationDeliveryRepository) {
        this.notificationService = notificationService;
        this.userService = userService;
        this.notificationDeliveryRepository = notificationDeliveryRepository;
    }

    // GET /api/notifications — returns notifications for the authenticated user
    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            @AuthenticationPrincipal UserDetails userDetails) {

        Long userId = userService.getUserByEmail(userDetails.getUsername()).getUserId();
        List<Notification> notifications = notificationService.getNotifications(userId);
        Map<Long, NotificationDelivery> deliveriesByNotificationId = loadDeliveriesSafely(notifications);
        List<NotificationResponse> list = notifications.stream()
                .map(n -> toResponse(n, deliveriesByNotificationId.get(n.getNotificationId())))
                .collect(Collectors.toList());
        return ResponseEntity.ok(list);
    }

    // PATCH /api/notifications/{id}/read
    // D2 — @AuthenticationPrincipal injected so the service can verify ownership.
    @PatchMapping("/{id}/read")
    public ResponseEntity<NotificationResponse> markAsRead(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        Notification notification = notificationService.markAsRead(id, userDetails.getUsername());
        return ResponseEntity.ok(toResponse(notification, loadDeliverySafely(notification.getNotificationId())));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Map<String, Integer>> markAllAsRead(
            @AuthenticationPrincipal UserDetails userDetails) {
        int updated = notificationService.markAllAsRead(userDetails.getUsername());
        return ResponseEntity.ok(Map.of("updated", updated));
    }

    private Map<Long, NotificationDelivery> loadDeliveriesSafely(List<Notification> notifications) {
        if (notificationDeliveryRepository == null || notifications.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = notifications.stream()
                .map(Notification::getNotificationId)
                .filter(id -> id != null)
                .toList();
        if (ids.isEmpty()) {
            return Collections.emptyMap();
        }
        try {
            return notificationDeliveryRepository.findByNotification_NotificationIdIn(ids).stream()
                    .filter(d -> d.getNotification() != null && d.getNotification().getNotificationId() != null)
                    .collect(Collectors.toMap(
                            d -> d.getNotification().getNotificationId(),
                            Function.identity(),
                            (a, b) -> a));
        } catch (DataAccessException ex) {
            return Collections.emptyMap();
        }
    }

    @Nullable
    private NotificationDelivery loadDeliverySafely(@Nullable Long notificationId) {
        if (notificationDeliveryRepository == null || notificationId == null) {
            return null;
        }
        try {
            return notificationDeliveryRepository.findByNotification_NotificationId(notificationId).orElse(null);
        } catch (DataAccessException ex) {
            return null;
        }
    }

    private NotificationResponse toResponse(Notification n, @Nullable NotificationDelivery d) {
        if (d == null) {
            return new NotificationResponse(
                    n.getNotificationId(),
                    n.getMessage(),
                    n.getIsRead(),
                    n.getCreatedAt(),
                    "GENERAL",
                    null,
                    null,
                    "SKIPPED",
                    "SKIPPED",
                    null);
        }
        return new NotificationResponse(
                n.getNotificationId(),
                n.getMessage(),
                n.getIsRead(),
                n.getCreatedAt(),
                d.getEventType(),
                d.getReferenceType(),
                d.getReferenceId(),
                d.getEmailStatus() != null ? d.getEmailStatus().name() : "SKIPPED",
                d.getPushStatus() != null ? d.getPushStatus().name() : "SKIPPED",
                d.getDeliveredAt());
    }
}
