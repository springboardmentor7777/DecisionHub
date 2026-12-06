
package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.*;
import com.decisionhub.security.DecisionAccess;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class CommentService {

    private final CommentRepository commentRepository;
    private final DecisionRepository decisionRepository;
    private final UserRepository userRepository;
    @Nullable
    private final NotificationService notificationService;

    public CommentService(CommentRepository commentRepository,
                          DecisionRepository decisionRepository,
                          UserRepository userRepository) {
        this(commentRepository, decisionRepository, userRepository, null);
    }

    @Autowired
    public CommentService(CommentRepository commentRepository,
                          DecisionRepository decisionRepository,
                          UserRepository userRepository,
                          @Nullable NotificationService notificationService) {
        this.commentRepository = commentRepository;
        this.decisionRepository = decisionRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    public Comment addComment(Long decisionId, Long parentId, String text) {
        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new ResourceNotFoundException("Decision not found"));
        DecisionAccess.requireView(decision);

        Comment comment = new Comment();
        comment.setUser(user);
        comment.setDecision(decision);
        comment.setCommentText(text);
        comment.setCreatedAt(LocalDateTime.now());

        Comment parent = null;
        if (parentId != null) {
            parent = commentRepository.findById(parentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent comment not found"));

            if (!parent.getDecision().getDecisionId().equals(decisionId)) {
                throw new IllegalArgumentException("Parent comment belongs to another decision");
            }

            comment.setParentComment(parent);
        }

        Comment saved = commentRepository.save(comment);
        notifyCommentParticipants(user, decision, parent, saved);
        return saved;
    }

    private void notifyCommentParticipants(User actor, Decision decision, @Nullable Comment parent, Comment saved) {
        if (notificationService == null) {
            return;
        }
        String actorName = (actor.getFullName() != null && !actor.getFullName().isBlank())
                ? actor.getFullName()
                : actor.getEmail();
        Long actorId = actor.getUserId();
        Long decisionOwnerId = decision.getCreatedBy() != null ? decision.getCreatedBy().getUserId() : null;
        if (decisionOwnerId != null && !decisionOwnerId.equals(actorId)) {
            notificationService.notifyUserSafe(
                    decisionOwnerId,
                    actorName + " commented on your decision \"" + decision.getTitle() + "\"",
                    "DECISION_COMMENT",
                    "DECISION",
                    decision.getDecisionId(),
                    "New comment on your decision");
        }
        if (parent != null && parent.getUser() != null) {
            Long parentAuthorId = parent.getUser().getUserId();
            if (parentAuthorId != null && !parentAuthorId.equals(actorId)
                    && !parentAuthorId.equals(decisionOwnerId)) {
                notificationService.notifyUserSafe(
                        parentAuthorId,
                        actorName + " replied to your comment on \"" + decision.getTitle() + "\"",
                        "COMMENT_REPLY",
                        "COMMENT",
                        saved.getCommentId(),
                        "New reply to your comment");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<Comment> getComments(Long decisionId) {
        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Decision not found"));
        DecisionAccess.requireView(decision);
        return commentRepository.findByDecision_DecisionIdOrderByCreatedAtAsc(decisionId)
                .stream()
                .filter(c -> !c.isHidden())
                .toList();
    }
}
