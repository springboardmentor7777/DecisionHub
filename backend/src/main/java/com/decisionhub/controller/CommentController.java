package com.decisionhub.controller;

import com.decisionhub.entity.Comment;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommentRepository;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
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

    @PostMapping
public ResponseEntity<?> createComment(@RequestBody Map<String, String> request) {
    UUID decisionId = UUID.fromString(request.get("decisionId"));
    UUID userId = UUID.fromString(request.get("userId"));
    String content = request.get("content");
    String commentType = request.getOrDefault("commentType", "STANDARD"); // 👈 New

    Decision decision = decisionRepository.findById(decisionId).orElseThrow();
    User user = userRepository.findById(userId).orElseThrow();

    Comment comment = Comment.builder()
            .decision(decision)
            .user(user)
            .content(content)
            .commentType(commentType) // 👈 New
            .createdAt(LocalDateTime.now())
            .build();

    return ResponseEntity.ok(commentRepository.save(comment));
}

    @PostMapping("/{id}/reply")
    public ResponseEntity<?> replyToComment(@PathVariable UUID id, @RequestBody Map<String, String> request) {
        Comment parent = commentRepository.findById(id).orElseThrow();
        UUID userId = UUID.fromString(request.get("userId"));
        User user = userRepository.findById(userId).orElseThrow();

        Comment reply = Comment.builder()
                .decision(parent.getDecision())
                .user(user)
                .content(request.get("content"))
                .parentComment(parent)
                .createdAt(LocalDateTime.now())
                .build();

        return ResponseEntity.ok(commentRepository.save(reply));
    }

    @GetMapping("/decision/{decisionId}")
    public ResponseEntity<List<Comment>> getComments(@PathVariable UUID decisionId) {
        return ResponseEntity.ok(commentRepository.findByDecisionIdAndParentCommentIsNull(decisionId));
    }
}