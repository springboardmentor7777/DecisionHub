package com.decisionhub.controller;

import com.decisionhub.repository.CommentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/moderation")
@RequiredArgsConstructor
public class ModerationController {

    private final CommentRepository commentRepository;

    // Only Moderators and Admins can delete comments
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    @DeleteMapping("/comments/{id}")
    public ResponseEntity<?> deleteComment(@PathVariable UUID id) {
        commentRepository.deleteById(id);
        return ResponseEntity.ok("Comment deleted successfully");
    }
}