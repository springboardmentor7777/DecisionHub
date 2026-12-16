package com.decisionhub.controller;

import com.decisionhub.entity.Comment;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommentRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.service.AuditService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/moderation")
@RequiredArgsConstructor
public class ModerationController {

    private final CommentRepository commentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    @DeleteMapping("/comments/{id}")
    public ResponseEntity<?> deleteComment(@PathVariable UUID id) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByEmail(email).orElseThrow();

        Comment comment = commentRepository.findById(id).orElseThrow();
        Decision decision = comment.getDecision();

        commentRepository.delete(comment);
        return ResponseEntity.ok("Comment deleted");
    }

    @PutMapping("/users/{id}/ban")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public ResponseEntity<?> banUser(@PathVariable UUID id) {
        User user = userRepository.findById(id).orElseThrow();
        user.setBanned(true);
        userRepository.save(user);

        String adminEmail = SecurityContextHolder.getContext().getAuthentication().getName();
        User admin = userRepository.findByEmail(adminEmail).orElseThrow();
        auditService.logAction(admin.getId(), "BAN_USER", "Banned user: " + user.getEmail());

        return ResponseEntity.ok("User banned");
    }

    @PutMapping("/users/{id}/unban")
    @PreAuthorize("hasRole('ADMINISTRATOR')")
    public ResponseEntity<?> unbanUser(@PathVariable UUID id) {
        User user = userRepository.findById(id).orElseThrow();
        user.setBanned(false);
        userRepository.save(user);
        return ResponseEntity.ok("User unbanned");
    }
}