package com.decisionhub.controller;

import com.decisionhub.dto.NotificationDtos.NotificationListResponse;
import com.decisionhub.dto.NotificationDtos.NotificationResponse;
import com.decisionhub.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping
    public NotificationListResponse list(Authentication auth) {
        return notificationService.list(auth.getName());
    }

    @PatchMapping("/{notificationId}/read")
    public NotificationResponse markRead(Authentication auth, @PathVariable Long notificationId) {
        return notificationService.markRead(auth.getName(), notificationId);
    }

    @PatchMapping("/read-all")
    public NotificationListResponse markAllRead(Authentication auth) {
        return notificationService.markAllRead(auth.getName());
    }
}
