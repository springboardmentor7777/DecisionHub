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

    @DeleteMapping("/comments/{id}")
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void remove(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        var comment = comments.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (!access.mayModerate(actor, comment.getDecision().getCommunityId())) {
            throw new ResponseStatusException(FORBIDDEN);
        }
        comment.redact();
    }
}
