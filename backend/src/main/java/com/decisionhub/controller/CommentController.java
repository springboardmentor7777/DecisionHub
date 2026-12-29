package com.decisionhub.controller;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import com.decisionhub.service.*;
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
@RequestMapping("/api/comments")
@RequiredArgsConstructor
@Transactional
public class CommentController {
    private final CommentRepository comments;
    private final DecisionRepository decisions;
    private final BoardAccess access;
    private final Inbox inbox;

    public record Feedback(UUID decisionId, @NotBlank @Size(max=4000) String content,
            @Pattern(regexp="STANDARD|SUGGESTION|EXPERT_ADVICE") String commentType) {
        String type() { return commentType == null ? "STANDARD" : commentType; }
    }

    // Flat parent IDs carry the thread without recursively serializing JPA entities.
    public record Entry(UUID id, UUID decisionId, UUID parentCommentId, String author, boolean mine,
                        String content, String commentType, LocalDateTime createdAt, boolean removed) {
        static Entry from(Comment c, User actor) {
            boolean removed = "REMOVED".equals(c.getCommentType());
            return new Entry(c.getId(), c.getDecision().getId(),
                    c.getParentComment() == null ? null : c.getParentComment().getId(),
                    removed ? "Removed" : c.getUser().getFullName(),
                    !removed && c.getUser().getId().equals(actor.getId()), c.getContent(),
                    Objects.requireNonNullElse(c.getCommentType(), "STANDARD"), c.getCreatedAt(), removed);
        }
    }

    @GetMapping("/decision/{id}")
    @Transactional(readOnly=true)
    public List<Entry> list(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        access.read(id, actor);
        return comments.findByDecisionIdOrderByCreatedAtAsc(id).stream().map(c -> Entry.from(c, actor)).toList();
    }

    @PostMapping
    public Entry create(@Valid @RequestBody Feedback body, @AuthenticationPrincipal User actor) {
        if (body.decisionId() == null) throw new ResponseStatusException(BAD_REQUEST, "Decision required");
        return add(access.read(body.decisionId(), actor), null, body, actor);
    }

    @PostMapping("/{id}/reply")
    public Entry reply(@PathVariable UUID id, @Valid @RequestBody Feedback body, @AuthenticationPrincipal User actor) {
        Comment parent = find(id);
        Decision board = access.read(parent.getDecision().getId(), actor);
        if (body.decisionId() != null && !board.getId().equals(body.decisionId())) {
            throw new ResponseStatusException(BAD_REQUEST, "Reply must belong to the same decision");
        }
        return add(board, parent, body, actor);
    }

    private Entry add(Decision board, Comment parent, Feedback body, User actor) {
        if (board.isLocked()) throw new ResponseStatusException(FORBIDDEN, "This discussion is locked");
        var now = LocalDateTime.now();
        Comment c = comments.save(Comment.builder().decision(board).user(actor).parentComment(parent)
                .content(body.content().trim()).commentType(body.type()).createdAt(now).updatedAt(now).build());
        Set<UUID> recipients = new HashSet<>();
        recipients.add(board.getCreatedBy());
        if (parent != null && BoardAccess.canRead(decisions, board, parent.getUser().getId())) {
            recipients.add(parent.getUser().getId());
        }
        recipients.remove(actor.getId());
        for (UUID recipient : recipients) {
            inbox.send(recipient, parent == null ? "COMMENT" : "REPLY",
                    (parent == null ? "New comment" : "New reply") + " · " + board.getTitle(), board.getId());
        }
        return Entry.from(c, actor);
    }

    @PutMapping("/{id}")
    public Entry edit(@PathVariable UUID id, @Valid @RequestBody Feedback body, @AuthenticationPrincipal User actor) {
        Comment c = own(id, actor);
        c.setContent(body.content().trim());
        if (body.commentType() != null) c.setCommentType(body.type());
        c.setUpdatedAt(LocalDateTime.now());
        return Entry.from(c, actor);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(NO_CONTENT)
    public void delete(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        own(id, actor).redact();
    }

    private Comment own(UUID id, User actor) {
        Comment c = find(id);
        access.read(c.getDecision().getId(), actor);
        if (!actor.getId().equals(c.getUser().getId())) throw new ResponseStatusException(FORBIDDEN);
        return c;
    }

    private Comment find(UUID id) {
        return comments.findById(id).filter(c -> !"REMOVED".equals(c.getCommentType()))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Comment unavailable"));
    }
}
