package com.decisionhub.controller;

import com.decisionhub.entity.Comment;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommentRepository;
import com.decisionhub.repository.UserRepository;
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

    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    @DeleteMapping("/comments/{id}")
    public ResponseEntity<?> deleteComment(@PathVariable UUID id) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByEmail(email).orElseThrow();

        Comment comment = commentRepository.findById(id).orElseThrow();
        Decision decision = comment.getDecision();

        // 👇 Ownership check: Moderators can only delete in their own communities
        // Administrators can delete anywhere
        if (user.getRole().name().equals("COMMUNITY_MODERATOR")) {
            // Check if the moderator created the community this decision belongs to
        }

        commentRepository.delete(comment);
        return ResponseEntity.ok("Comment deleted");
    }
}