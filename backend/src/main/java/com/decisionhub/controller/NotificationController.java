package com.decisionhub.controller;

import com.decisionhub.dto.NotificationResponse;
import com.decisionhub.entity.Notification;
import com.decisionhub.entity.User;
import com.decisionhub.repository.NotificationRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.service.EmailService;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;


    // GET /api/notifications — only the authenticated user's notifications
    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getMyNotifications() {
        String email = currentUserEmail();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        List<NotificationResponse> list = notificationRepository
                .findByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(NotificationResponse::from)
                .toList();

        return ResponseEntity.ok(list);
    }

    // POST /api/notifications — create a notification for a given user
    @PostMapping
    public ResponseEntity<NotificationResponse> createNotification(@RequestBody Map<String, String> request) {
        UUID userId = UUID.fromString(request.get("userId"));
        String message = request.get("message");

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Notification notification = Notification.builder()
                .user(user)
                .message(message)
                .isRead(false)
                .createdAt(LocalDateTime.now())
                .build();

        Notification saved = notificationRepository.save(notification);
        emailService.sendEmail(user.getEmail(), "DecisionHub Notification", message);
        return ResponseEntity.ok(NotificationResponse.from(saved));
    }

    // PUT /api/notifications/{id}/read — owner-only
    @PutMapping("/{id}/read")
    public ResponseEntity<String> markAsRead(@PathVariable UUID id) {
        String email = currentUserEmail();

        Notification notification = notificationRepository
                .findByIdAndUser_Email(id, email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "You can only mark your own notifications as read"));

        notification.setRead(true);
        notificationRepository.save(notification);

        return ResponseEntity.ok("Notification marked as read");
    }

    private String currentUserEmail() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }
}