package com.decisionhub.controller;

import com.decisionhub.dto.NotificationResponse;
import com.decisionhub.entity.User;
import com.decisionhub.repository.*;
import com.decisionhub.service.Inbox;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationRepository notifications;
    private final UserRepository users;
    private final Inbox inbox;
    private final com.decisionhub.service.EmailService email;

    @GetMapping
    public List<NotificationResponse> list(@AuthenticationPrincipal User actor) {
        return notifications.findByUser_IdOrderByCreatedAtDesc(actor.getId()).stream()
                .map(NotificationResponse::from).toList();
    }

    public record Notice(@NotNull UUID userId, @NotBlank @Size(max=1000) String message) {}

    @PostMapping
    @Transactional
    public NotificationResponse create(@Valid @RequestBody Notice body) {
        var recipient = users.findById(body.userId()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        UUID id = inbox.send(body.userId(), "SYSTEM", body.message(), null);
        email.sendEmail(recipient.getEmail(), "DecisionHub Notification", body.message());
        return NotificationResponse.from(notifications.findById(id).orElseThrow());
    }

    @PutMapping("/{id}/read")
    @Transactional
    public NotificationResponse markRead(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        var notice = notifications.findByIdAndUser_Email(id, actor.getEmail())
                .orElseThrow(() -> new ResponseStatusException(FORBIDDEN, "Not your notification"));
        notice.setRead(true);
        if (notice.getReadAt() == null) notice.setReadAt(LocalDateTime.now());
        return NotificationResponse.from(notice);
    }
}
