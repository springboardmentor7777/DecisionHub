package com.decisionhub.service;

import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.MentionResponse;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.DiscussionCommentMention;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.DiscussionCommentMentionRepository;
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

    public static final int MAX_MENTIONS_PER_COMMENT = 10;

    private final DiscussionCommentRepository commentRepo;
    private final DiscussionRepository discussionRepo;
    private final UserRepository userRepo;
    private final CommunitySecurity communitySecurity;
    @Nullable
    private final DiscussionCommentMentionRepository mentionRepo;
    @Nullable
    private final NotificationService notificationService;

    public DiscussionCommentService(
            DiscussionCommentRepository commentRepo,
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunitySecurity communitySecurity) {
        this(commentRepo, discussionRepo, userRepo, communitySecurity, null, null);
    }

    public DiscussionCommentService(
            DiscussionCommentRepository commentRepo,
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunitySecurity communitySecurity,
            @Nullable NotificationService notificationService) {
        this(commentRepo, discussionRepo, userRepo, communitySecurity, null, notificationService);
    }

    @Autowired
    public DiscussionCommentService(
            DiscussionCommentRepository commentRepo,
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunitySecurity communitySecurity,
            @Nullable DiscussionCommentMentionRepository mentionRepo,
            @Nullable NotificationService notificationService) {
        this.commentRepo = commentRepo;
        this.discussionRepo = discussionRepo;
        this.userRepo = userRepo;
        this.communitySecurity = communitySecurity;
        this.mentionRepo = mentionRepo;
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
        List<User> mentionedUsers = resolveAndValidateMentions(request.getMentionedUserIds());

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
        persistMentions(saved, mentionedUsers);
        syncReplyCount(discussion);
        notifyParticipants(author, discussion, parent, saved);
        notifyMentionedUsers(author, discussion, saved, mentionedUsers);
        return toResponse(saved, toMentionResponses(mentionedUsers));
    }

    private void notifyParticipants(User author, Discussion discussion, @Nullable DiscussionComment parent, DiscussionComment saved) {
        if (notificationService == null) {
            return;
        }
        String authorName = resolveDisplayName(author);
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

    private void notifyMentionedUsers(
            @Nullable User author,
            Discussion discussion,
            DiscussionComment saved,
            @Nullable List<User> newlyMentionedUsers) {
        if (notificationService == null || newlyMentionedUsers == null || newlyMentionedUsers.isEmpty()) {
            return;
        }
        String authorName = resolveDisplayName(author);
        Long actorId = author != null ? author.getUserId() : null;
        Set<Long> notifiedUserIds = new HashSet<>();

        for (User target : newlyMentionedUsers) {
            if (target == null || target.getUserId() == null) {
                continue;
            }
            if (target.getUserId().equals(actorId)) {
                continue;
            }
            if (!notifiedUserIds.add(target.getUserId())) {
                continue;
            }
            notificationService.notifyUserSafe(
                    target.getUserId(),
                    authorName + " mentioned you in a comment on \"" + discussion.getTitle() + "\"",
                    "COMMENT_MENTION",
                    "DISCUSSION_COMMENT",
                    saved.getCommentId(),
                    "You were mentioned in a comment");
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

        Map<Long, List<MentionResponse>> mentionsByComment = loadMentionsByCommentIds(
                entities.stream().map(DiscussionComment::getCommentId).toList());

        if (!threaded) {
            return entities.stream()
                    .map(c -> toResponse(c, mentionsByComment.getOrDefault(c.getCommentId(), List.of())))
                    .toList();
        }
        return buildThreadTree(entities, mentionsByComment);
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
        Map<Long, List<MentionResponse>> mentionsByComment = loadMentionsByCommentIds(
                allVisible.stream().map(DiscussionComment::getCommentId).toList());
        Map<Long, DiscussionCommentResponse> byId = new LinkedHashMap<>();

        for (DiscussionComment entity : allVisible) {
            byId.put(
                    entity.getCommentId(),
                    toResponse(entity, mentionsByComment.getOrDefault(entity.getCommentId(), List.of())));
        }
        for (DiscussionComment entity : allVisible) {
            if (entity.getParentComment() != null) {
                Long parentId = entity.getParentComment().getCommentId();
                DiscussionCommentResponse child = byId.get(entity.getCommentId());
                DiscussionCommentResponse parent = byId.get(parentId);
                if (parent != null) {
                    parent.getReplies().add(child);
                }
            }
        }

        List<DiscussionCommentResponse> content = roots.getContent().stream()
                .map(r -> byId.getOrDefault(
                        r.getCommentId(),
                        toResponse(r, mentionsByComment.getOrDefault(r.getCommentId(), List.of()))))
                .toList();
        return new PageImpl<>(content, pageable, roots.getTotalElements());
    }

    @Transactional
    public DiscussionCommentResponse updateComment(
            Long discussionId, Long commentId, UpdateDiscussionCommentRequest request) {
        Discussion discussion = findVisibleDiscussion(discussionId);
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
        if (comment.isHidden()) {
            throw new IllegalStateException("Hidden comments cannot be edited");
        }

        List<User> requestedMentions = request.getMentionedUserIds() != null
                ? resolveAndValidateMentions(request.getMentionedUserIds())
                : null;

        comment.setCommentText(request.getCommentText().trim());
        if (request.getSuggestion() != null) {
            comment.setSuggestion(request.getSuggestion());
        }
        if (request.getExpertAdvice() != null) {
            comment.setExpertAdvice(request.getExpertAdvice());
        }
        comment.setUpdatedAt(LocalDateTime.now());

        DiscussionComment saved = commentRepo.save(comment);
        List<MentionResponse> responseMentions;

        if (requestedMentions != null) {
            List<User> newlyAdded = syncMentionsForUpdate(saved, requestedMentions);
            notifyMentionedUsers(saved.getUser(), discussion, saved, newlyAdded);
            responseMentions = toMentionResponses(requestedMentions);
        } else {
            responseMentions = loadMentionsForSingleComment(saved.getCommentId());
        }

        return toResponse(saved, responseMentions);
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

        if (mentionRepo != null) {
            mentionRepo.deleteByComment_CommentId(commentId);
            mentionRepo.flush();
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
        return toResponse(saved, loadMentionsForSingleComment(saved.getCommentId()));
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
        return toResponse(saved, loadMentionsForSingleComment(saved.getCommentId()));
    }

    public DiscussionCommentResponse toResponse(DiscussionComment c) {
        return toResponse(c, List.of());
    }

    public DiscussionCommentResponse toResponse(DiscussionComment c, List<MentionResponse> mentions) {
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
                c.getUpdatedAt(),
                mentions);
    }

    private List<User> resolveAndValidateMentions(@Nullable List<Long> rawIds) {
        if (rawIds == null || rawIds.isEmpty()) {
            return List.of();
        }

        Set<Long> uniqueIds = new LinkedHashSet<>();
        for (Long id : rawIds) {
            if (id == null || id <= 0) {
                throw new IllegalArgumentException("Invalid mentioned user ID");
            }
            uniqueIds.add(id);
        }

        if (uniqueIds.size() > MAX_MENTIONS_PER_COMMENT) {
            throw new IllegalArgumentException(
                    "At most " + MAX_MENTIONS_PER_COMMENT + " users can be mentioned in a comment");
        }

        List<User> foundUsers = userRepo.findAllById(uniqueIds);
        Map<Long, User> byId = new HashMap<>();
        for (User u : foundUsers) {
            if (u != null && u.getUserId() != null) {
                byId.put(u.getUserId(), u);
            }
        }

        if (byId.size() != uniqueIds.size()) {
            throw new IllegalArgumentException("One or more mentioned users do not exist");
        }

        List<User> ordered = new ArrayList<>(uniqueIds.size());
        for (Long id : uniqueIds) {
            ordered.add(byId.get(id));
        }
        return ordered;
    }

    private void persistMentions(DiscussionComment comment, List<User> mentionedUsers) {
        if (mentionRepo == null || mentionedUsers == null || mentionedUsers.isEmpty()) {
            return;
        }
        List<DiscussionCommentMention> entities = new ArrayList<>(mentionedUsers.size());
        for (User user : mentionedUsers) {
            DiscussionCommentMention mention = new DiscussionCommentMention();
            mention.setComment(comment);
            mention.setMentionedUser(user);
            mention.setCreatedAt(LocalDateTime.now());
            entities.add(mention);
        }
        mentionRepo.saveAll(entities);
    }

    private List<User> syncMentionsForUpdate(DiscussionComment comment, List<User> requestedUsers) {
        if (mentionRepo == null) {
            return List.of();
        }

        Long commentId = comment.getCommentId();
        List<DiscussionCommentMention> existing = mentionRepo.findByComment_CommentIdOrderByMentionIdAsc(commentId);

        Set<Long> existingUserIds = new LinkedHashSet<>();
        for (DiscussionCommentMention row : existing) {
            if (row.getMentionedUser() != null && row.getMentionedUser().getUserId() != null) {
                existingUserIds.add(row.getMentionedUser().getUserId());
            }
        }

        Set<Long> requestedUserIds = new LinkedHashSet<>();
        List<User> newlyAddedUsers = new ArrayList<>();
        for (User user : requestedUsers) {
            Long uid = user.getUserId();
            requestedUserIds.add(uid);
            if (!existingUserIds.contains(uid)) {
                newlyAddedUsers.add(user);
            }
        }

        Set<Long> toRemoveIds = new LinkedHashSet<>(existingUserIds);
        toRemoveIds.removeAll(requestedUserIds);

        if (!toRemoveIds.isEmpty()) {
            mentionRepo.deleteByComment_CommentIdAndMentionedUser_UserIdIn(commentId, toRemoveIds);
            mentionRepo.flush();
            if (comment.getMentions() != null && !comment.getMentions().isEmpty()) {
                comment.getMentions().removeIf(m ->
                        m.getMentionedUser() != null && toRemoveIds.contains(m.getMentionedUser().getUserId()));
            }
        }

        if (!newlyAddedUsers.isEmpty()) {
            persistMentions(comment, newlyAddedUsers);
        }

        return newlyAddedUsers;
    }

    private Map<Long, List<MentionResponse>> loadMentionsByCommentIds(Collection<Long> commentIds) {
        if (mentionRepo == null || commentIds == null || commentIds.isEmpty()) {
            return Collections.emptyMap();
        }
        List<DiscussionCommentMention> rows = mentionRepo.findWithUserByCommentIds(commentIds);
        Map<Long, List<MentionResponse>> grouped = new HashMap<>();
        for (DiscussionCommentMention row : rows) {
            if (row.getComment() != null && row.getMentionedUser() != null) {
                grouped.computeIfAbsent(row.getComment().getCommentId(), k -> new ArrayList<>())
                        .add(toMentionResponse(row.getMentionedUser()));
            }
        }
        return grouped;
    }

    private List<MentionResponse> loadMentionsForSingleComment(Long commentId) {
        if (mentionRepo == null || commentId == null) {
            return List.of();
        }
        return mentionRepo.findWithUserByCommentIds(List.of(commentId)).stream()
                .map(DiscussionCommentMention::getMentionedUser)
                .filter(Objects::nonNull)
                .map(this::toMentionResponse)
                .toList();
    }

    private List<MentionResponse> toMentionResponses(List<User> users) {
        if (users == null || users.isEmpty()) {
            return List.of();
        }
        return users.stream().map(this::toMentionResponse).toList();
    }

    private MentionResponse toMentionResponse(User user) {
        String role = (user.getRole() != null && user.getRole().getRoleName() != null)
                ? user.getRole().getRoleName()
                : "USER";
        return new MentionResponse(user.getUserId(), user.getFullName(), role);
    }

    private String resolveDisplayName(@Nullable User user) {
        if (user == null) {
            return "Someone";
        }
        if (user.getFullName() != null && !user.getFullName().isBlank()) {
            return user.getFullName();
        }
        return user.getEmail() != null ? user.getEmail() : "Someone";
    }

    private List<DiscussionCommentResponse> buildThreadTree(
            List<DiscussionComment> entities,
            Map<Long, List<MentionResponse>> mentionsByComment) {
        Map<Long, DiscussionCommentResponse> byId = new LinkedHashMap<>();
        List<DiscussionCommentResponse> roots = new ArrayList<>();

        for (DiscussionComment entity : entities) {
            byId.put(
                    entity.getCommentId(),
                    toResponse(entity, mentionsByComment.getOrDefault(entity.getCommentId(), List.of())));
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
