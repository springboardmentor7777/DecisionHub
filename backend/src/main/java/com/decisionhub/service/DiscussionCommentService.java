package com.decisionhub.service;

import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.DiscussionRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.security.CommunitySecurity;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.lang.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class DiscussionCommentService {

    private final DiscussionCommentRepository commentRepo;
    private final DiscussionRepository discussionRepo;
    private final UserRepository userRepo;
    private final CommunitySecurity communitySecurity;
    @Nullable
    private final NotificationService notificationService;

    public DiscussionCommentService(
            DiscussionCommentRepository commentRepo,
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunitySecurity communitySecurity) {
        this(commentRepo, discussionRepo, userRepo, communitySecurity, null);
    }

    @Autowired
    public DiscussionCommentService(
            DiscussionCommentRepository commentRepo,
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunitySecurity communitySecurity,
            @Nullable NotificationService notificationService) {
        this.commentRepo = commentRepo;
        this.discussionRepo = discussionRepo;
        this.userRepo = userRepo;
        this.communitySecurity = communitySecurity;
        this.notificationService = notificationService;
    }

    @Transactional
    public DiscussionCommentResponse addComment(Long discussionId, DiscussionCommentRequest request) {
        Discussion discussion = findVisibleDiscussion(discussionId);
        communitySecurity.requireCommunityMemberAccess(discussion.getCommunity());

        if (discussion.isLocked()) {
            throw new IllegalStateException("Discussion is locked; new replies are disabled");
        }

        User author = currentUser();
        DiscussionComment comment = new DiscussionComment();
        comment.setDiscussion(discussion);
        comment.setUser(author);
        comment.setCommentText(request.getCommentText().trim());
        comment.setSuggestion(Boolean.TRUE.equals(request.getSuggestion()));
        comment.setExpertAdvice(Boolean.TRUE.equals(request.getExpertAdvice()));
        comment.setCreatedAt(LocalDateTime.now());

        DiscussionComment parent = null;
        if (request.getParentId() != null) {
            parent = commentRepo.findById(request.getParentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Parent comment not found"));
            if (!parent.getDiscussion().getId().equals(discussionId)) {
                throw new IllegalArgumentException("Parent comment belongs to another discussion");
            }
            if (parent.isHidden()) {
                throw new IllegalArgumentException("Cannot reply to a hidden comment");
            }
            comment.setParentComment(parent);
        }

        DiscussionComment saved = commentRepo.save(comment);
        syncReplyCount(discussion);
        notifyParticipants(author, discussion, parent, saved);
        return toResponse(saved);
    }

    private void notifyParticipants(User author, Discussion discussion, @Nullable DiscussionComment parent, DiscussionComment saved) {
        if (notificationService == null) {
            return;
        }
        String authorName = (author.getFullName() != null && !author.getFullName().isBlank())
                ? author.getFullName()
                : author.getEmail();
        Long actorId = author.getUserId();
        Long discussionOwnerId = discussion.getUser() != null ? discussion.getUser().getUserId() : null;
        if (discussionOwnerId != null && !discussionOwnerId.equals(actorId)) {
            notificationService.notifyUserSafe(
                    discussionOwnerId,
                    authorName + " replied to your discussion \"" + discussion.getTitle() + "\"",
                    "DISCUSSION_COMMENT",
                    "DISCUSSION",
                    discussion.getId(),
                    "New reply on your discussion");
        }
        if (parent != null && parent.getUser() != null) {
            Long parentOwnerId = parent.getUser().getUserId();
            if (parentOwnerId != null && !parentOwnerId.equals(actorId)
                    && !parentOwnerId.equals(discussionOwnerId)) {
                notificationService.notifyUserSafe(
                        parentOwnerId,
                        authorName + " replied to your comment in \"" + discussion.getTitle() + "\"",
                        "DISCUSSION_REPLY",
                        "DISCUSSION_COMMENT",
                        saved.getCommentId(),
                        "New reply to your comment");
            }
        }
    }

    @Transactional(readOnly = true)
    public List<DiscussionCommentResponse> getComments(Long discussionId, boolean threaded) {
        Discussion discussion = findVisibleDiscussion(discussionId);
        communitySecurity.requireCommunityMemberAccess(discussion.getCommunity());

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isModOrAdmin = communitySecurity.isModeratorOrAdminForCommunity(discussion.getCommunity(), auth);

        List<DiscussionComment> entities = isModOrAdmin
                ? commentRepo.findByDiscussion_IdOrderByCreatedAtAsc(discussionId)
                : commentRepo.findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(discussionId);

        if (!threaded) {
            return entities.stream().map(this::toResponse).toList();
        }
        return buildThreadTree(entities);
    }

    @Transactional(readOnly = true)
    public Page<DiscussionCommentResponse> getPagedRootComments(Long discussionId, Pageable pageable) {
        Discussion discussion = findVisibleDiscussion(discussionId);
        communitySecurity.requireCommunityMemberAccess(discussion.getCommunity());

        Page<DiscussionComment> roots = commentRepo
                .findByDiscussion_IdAndParentCommentIsNullAndIsHiddenFalseOrderByCreatedAtAsc(
                        discussionId, pageable);

        List<DiscussionComment> allVisible = commentRepo
                .findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(discussionId);
        Map<Long, List<DiscussionCommentResponse>> childrenByParent = new HashMap<>();
        Map<Long, DiscussionCommentResponse> byId = new LinkedHashMap<>();

        for (DiscussionComment entity : allVisible) {
            byId.put(entity.getCommentId(), toResponse(entity));
        }
        for (DiscussionComment entity : allVisible) {
            if (entity.getParentComment() != null) {
                Long parentId = entity.getParentComment().getCommentId();
                DiscussionCommentResponse child = byId.get(entity.getCommentId());
                DiscussionCommentResponse parent = byId.get(parentId);
                if (parent != null) {
                    parent.getReplies().add(child);
                }
                childrenByParent.computeIfAbsent(parentId, k -> new ArrayList<>()).add(child);
            }
        }

        List<DiscussionCommentResponse> content = roots.getContent().stream()
                .map(r -> byId.getOrDefault(r.getCommentId(), toResponse(r)))
                .toList();
        return new PageImpl<>(content, pageable, roots.getTotalElements());
    }

    @Transactional
    public DiscussionCommentResponse updateComment(
            Long discussionId, Long commentId, UpdateDiscussionCommentRequest request) {
        Discussion discussion = findDiscussionOrThrow(discussionId);
        communitySecurity.requireCommunityMemberAccess(discussion.getCommunity());

        DiscussionComment comment = findCommentForDiscussion(discussionId, commentId);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isAuthor = comment.getUser() != null && auth != null
                && comment.getUser().getEmail().equalsIgnoreCase(auth.getName());

        if (!isAuthor) {
            throw new AccessDeniedException("Only the comment author can edit this reply");
        }
        if (discussion.isLocked()) {
            throw new IllegalStateException("Discussion is locked; replies cannot be edited");
        }

        comment.setCommentText(request.getCommentText().trim());
        if (request.getSuggestion() != null) {
            comment.setSuggestion(request.getSuggestion());
        }
        if (request.getExpertAdvice() != null) {
            comment.setExpertAdvice(request.getExpertAdvice());
        }
        comment.setUpdatedAt(LocalDateTime.now());
        return toResponse(commentRepo.save(comment));
    }

    @Transactional
    public void deleteComment(Long discussionId, Long commentId) {
        Discussion discussion = findDiscussionOrThrow(discussionId);
        DiscussionComment comment = findCommentForDiscussion(discussionId, commentId);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isModOrAdmin = communitySecurity.isModeratorOrAdminForCommunity(discussion.getCommunity(), auth);
        boolean isAuthor = comment.getUser() != null && auth != null
                && comment.getUser().getEmail().equalsIgnoreCase(auth.getName());

        if (!isAuthor && !isModOrAdmin) {
            throw new AccessDeniedException("You do not have permission to delete this reply");
        }
        if (discussion.isLocked() && !isModOrAdmin) {
            throw new IllegalStateException("Locked discussion replies can only be deleted by a moderator or administrator");
        }

        commentRepo.delete(comment);
        commentRepo.flush();
        syncReplyCount(discussion);
    }

    @Transactional
    public DiscussionCommentResponse highlightComment(
            Long discussionId, Long commentId, HighlightDiscussionRequest request) {
        Discussion discussion = findDiscussionOrThrow(discussionId);
        communitySecurity.requireModerationScope(discussion.getCommunity());

        DiscussionComment comment = findCommentForDiscussion(discussionId, commentId);
        User actor = currentUser();
        boolean highlighted = request == null || request.isHighlighted();
        comment.setHighlighted(highlighted);
        comment.setHighlightedBy(highlighted ? actor : null);
        if (request != null && request.getExpertAdvice() != null) {
            comment.setExpertAdvice(request.getExpertAdvice());
        } else if (highlighted) {
            comment.setExpertAdvice(true);
        }
        comment.setUpdatedAt(LocalDateTime.now());
        DiscussionComment saved = commentRepo.save(comment);
        if (highlighted && notificationService != null && saved.getUser() != null
                && !saved.getUser().getUserId().equals(actor.getUserId())) {
            notificationService.notifyUserSafe(
                    saved.getUser().getUserId(),
                    "Your comment in \"" + discussion.getTitle() + "\" was highlighted as expert advice",
                    "EXPERT_ADVICE",
                    "DISCUSSION_COMMENT",
                    saved.getCommentId(),
                    "Comment Highlighted as Expert Advice");
        }
        return toResponse(saved);
    }

    @Transactional
    public DiscussionCommentResponse setExpertAdvice(
            Long discussionId, Long commentId, boolean expertAdvice) {
        Discussion discussion = findDiscussionOrThrow(discussionId);
        communitySecurity.requireModerationScope(discussion.getCommunity());

        DiscussionComment comment = findCommentForDiscussion(discussionId, commentId);
        User actor = currentUser();
        comment.setExpertAdvice(expertAdvice);
        comment.setUpdatedAt(LocalDateTime.now());
        DiscussionComment saved = commentRepo.save(comment);
        if (expertAdvice && notificationService != null && saved.getUser() != null
                && !saved.getUser().getUserId().equals(actor.getUserId())) {
            notificationService.notifyUserSafe(
                    saved.getUser().getUserId(),
                    "Your comment in \"" + discussion.getTitle() + "\" was tagged as expert advice",
                    "EXPERT_ADVICE",
                    "DISCUSSION_COMMENT",
                    saved.getCommentId(),
                    "Comment Tagged as Expert Advice");
        }
        return toResponse(saved);
    }

    public DiscussionCommentResponse toResponse(DiscussionComment c) {
        return new DiscussionCommentResponse(
                c.getCommentId(),
                c.getDiscussion().getId(),
                c.getUser() != null ? c.getUser().getUserId() : null,
                c.getUser() != null ? c.getUser().getFullName() : null,
                c.getUser() != null ? c.getUser().getEmail() : null,
                c.getParentComment() != null ? c.getParentComment().getCommentId() : null,
                c.getCommentText(),
                c.isSuggestion(),
                c.isExpertAdvice(),
                c.isHighlighted(),
                c.getHighlightedBy() != null ? c.getHighlightedBy().getEmail() : null,
                c.isHidden(),
                c.getCreatedAt(),
                c.getUpdatedAt());
    }

    private List<DiscussionCommentResponse> buildThreadTree(List<DiscussionComment> entities) {
        Map<Long, DiscussionCommentResponse> byId = new LinkedHashMap<>();
        List<DiscussionCommentResponse> roots = new ArrayList<>();

        for (DiscussionComment entity : entities) {
            byId.put(entity.getCommentId(), toResponse(entity));
        }
        for (DiscussionComment entity : entities) {
            DiscussionCommentResponse node = byId.get(entity.getCommentId());
            if (entity.getParentComment() != null) {
                DiscussionCommentResponse parent = byId.get(entity.getParentComment().getCommentId());
                if (parent != null) {
                    parent.getReplies().add(node);
                } else {
                    roots.add(node);
                }
            } else {
                roots.add(node);
            }
        }
        return roots;
    }

    private void syncReplyCount(Discussion discussion) {
        long count = commentRepo.countByDiscussion_IdAndIsHiddenFalse(discussion.getId());
        discussion.setReplies((int) count);
        discussionRepo.save(discussion);
    }

    private Discussion findDiscussionOrThrow(Long discussionId) {
        return discussionRepo.findById(discussionId)
                .orElseThrow(() -> new ResourceNotFoundException("Discussion not found"));
    }

    private Discussion findVisibleDiscussion(Long discussionId) {
        Discussion d = findDiscussionOrThrow(discussionId);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (d.isHidden() && !communitySecurity.isModeratorOrAdminForCommunity(d.getCommunity(), auth)) {
            throw new ResourceNotFoundException("Discussion not found");
        }
        return d;
    }

    private DiscussionComment findCommentForDiscussion(Long discussionId, Long commentId) {
        DiscussionComment comment = commentRepo.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Discussion comment not found"));
        if (!comment.getDiscussion().getId().equals(discussionId)) {
            throw new IllegalArgumentException("Comment does not belong to this discussion");
        }
        return comment;
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepo.findByEmail(auth.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
