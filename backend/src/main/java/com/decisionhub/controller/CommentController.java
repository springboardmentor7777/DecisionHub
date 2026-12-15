package com.decisionhub.controller;

import com.decisionhub.entity.Comment;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import com.decisionhub.entity.Notification;
import com.decisionhub.repository.CommentRepository;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.NotificationRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/comments")
@RequiredArgsConstructor
public class CommentController {

    private final CommentRepository commentRepository;
    private final DecisionRepository decisionRepository;
    private final UserRepository userRepository;
    private final NotificationRepository notificationRepository;

    private static final List<String> ALLOWED_TYPES =
            List.of("STANDARD", "SUGGESTION", "EXPERT_ADVICE");

    @PostMapping
    public ResponseEntity<?> createComment(@RequestBody Map<String, String> request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByEmail(email).orElseThrow();

        UUID decisionId = UUID.fromString(request.get("decisionId"));
        Decision decision = decisionRepository.findById(decisionId).orElseThrow();

        if (decision.isLocked()) {
            return ResponseEntity.status(403).body("This decision is locked. No new comments allowed.");
        }
        
        // 👇 Validate commentType
        String commentType = request.getOrDefault("commentType", "STANDARD");
        if (!ALLOWED_TYPES.contains(commentType)) {
            return ResponseEntity.badRequest()
                    .body("Invalid comment type. Allowed: STANDARD, SUGGESTION, EXPERT_ADVICE");
        }

        Comment comment = Comment.builder()
                .decision(decision)
                .user(user)
                .content(request.get("content"))
                .commentType(commentType)
                .createdAt(LocalDateTime.now())
                .build();

        commentRepository.save(comment);

        // Auto-notify the decision owner (if not the same user)
        if (decision.getCreatedBy() != null && !decision.getCreatedBy().equals(user.getId())) {
            userRepository.findById(decision.getCreatedBy()).ifPresent(owner -> {
                Notification notification = Notification.builder()
                        .user(owner)
                        .message("New comment on your decision: " + decision.getTitle())
                        .isRead(false)
                        .createdAt(LocalDateTime.now())
                        .build();
                notificationRepository.save(notification);
            });
        }

        return ResponseEntity.ok(comment);
    }

    @PostMapping("/{id}/reply")
    public ResponseEntity<?> replyToComment(@PathVariable UUID id,
                                            @RequestBody Map<String, String> request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByEmail(email).orElseThrow();

        Comment parent = commentRepository.findById(id).orElseThrow();

        Comment reply = Comment.builder()
                .decision(parent.getDecision())
                .user(user)
                .content(request.get("content"))
                .commentType("STANDARD") // 👈 Reply defaults to STANDARD
                .parentComment(parent)
                .createdAt(LocalDateTime.now())
                .build();

        return ResponseEntity.ok(commentRepository.save(reply));
    }

    @GetMapping("/decision/{decisionId}")
    public ResponseEntity<List<Comment>> getComments(@PathVariable UUID decisionId) {
        return ResponseEntity.ok(
                commentRepository.findByDecisionIdAndParentCommentIsNull(decisionId));
    }
}