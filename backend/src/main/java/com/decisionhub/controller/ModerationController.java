package com.decisionhub.controller;

import com.decisionhub.entity.User;
import com.decisionhub.repository.CommentRepository;
import com.decisionhub.service.BoardAccess;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/moderation")
@RequiredArgsConstructor
public class ModerationController {
    private final CommentRepository comments;
    private final BoardAccess access;
    private final com.decisionhub.repository.UserRepository users;
    private final com.decisionhub.service.AuditService audit;

    @DeleteMapping("/comments/{id}")
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void remove(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        var comment = comments.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (!access.mayModerate(actor, comment.getDecision().getCommunityId())) {
            throw new ResponseStatusException(FORBIDDEN);
        }
        comment.redact();
        audit.logAction(actor.getId(), "DELETE_COMMENT", "Removed comment: " + id);
    }

    @PutMapping("/users/{id}/ban")
    @Transactional
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMINISTRATOR')")
    public String ban(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        setBanned(id, true, actor);
        return "User banned";
    }

    @PutMapping("/users/{id}/unban")
    @Transactional
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMINISTRATOR')")
    public String unban(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        setBanned(id, false, actor);
        return "User unbanned";
    }

    private void setBanned(UUID id, boolean banned, User actor) {
        if (id.equals(actor.getId())) {
            throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "You cannot ban yourself");
        }
        User user = users.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        user.setBanned(banned);
        audit.logAction(actor.getId(), banned ? "BAN_USER" : "UNBAN_USER", "User: " + user.getEmail());
    }
}
