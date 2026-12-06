package com.decisionhub.service;

import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionType;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.CommunityRepository;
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
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DiscussionService {

    private final DiscussionRepository discussionRepo;
    private final UserRepository userRepo;
    private final CommunityRepository communityRepo;
    private final CommunitySecurity communitySecurity;
    @Nullable
    private final NotificationService notificationService;

    public DiscussionService(
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunityRepository communityRepo,
            CommunitySecurity communitySecurity) {
        this(discussionRepo, userRepo, communityRepo, communitySecurity, null);
    }

    @Autowired
    public DiscussionService(
            DiscussionRepository discussionRepo,
            UserRepository userRepo,
            CommunityRepository communityRepo,
            CommunitySecurity communitySecurity,
            @Nullable NotificationService notificationService) {
        this.discussionRepo = discussionRepo;
        this.userRepo = userRepo;
        this.communityRepo = communityRepo;
        this.communitySecurity = communitySecurity;
        this.notificationService = notificationService;
    }

    @Transactional
    public DiscussionResponse create(DiscussionRequest request) {
        User user = currentUser();

        Discussion d = new Discussion();
        d.setUser(user);
        d.setTitle(request.getTitle().trim());
        d.setBody(request.getBody().trim());
        d.setCategory(request.getCategory().trim());
        d.setDiscussionType(parseDiscussionType(request.getDiscussionType()));
        d.setExpertAdvice(Boolean.TRUE.equals(request.getExpertAdvice())
                || d.getDiscussionType() == DiscussionType.ADVICE);
        d.setTags(tagsToString(request.getTags()));
        d.setReplies(0);
        d.setHidden(false);
        d.setLocked(false);
        d.setHighlighted(false);

        if (request.getCommunityId() != null) {
            Community community = communityRepo.findById(request.getCommunityId())
                    .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
            communitySecurity.requireCommunityMemberAccess(community);
            d.setCommunity(community);
        }

        return toResponse(discussionRepo.save(d));
    }

    @Transactional(readOnly = true)
    public List<DiscussionResponse> getAll(String category) {
        return getAll(category, null, null);
    }

    @Transactional(readOnly = true)
    public List<DiscussionResponse> getAll(String category, Long communityId, String type) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        DiscussionType parsedType = (type != null && !type.isBlank()) ? parseDiscussionType(type) : null;

        List<Discussion> list;
        if (communityId != null) {
            Community community = communityRepo.findById(communityId)
                    .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
            communitySecurity.requireCommunityMemberAccess(community);
            list = discussionRepo.findByCommunity_CommunityIdOrderByCreatedAtDesc(communityId);
        } else if (category != null && !category.isBlank()) {
            list = discussionRepo.findByCategoryOrderByCreatedAtDesc(category.trim());
        } else {
            list = discussionRepo.findAllByOrderByCreatedAtDesc();
        }

        return list.stream()
                .filter(d -> !d.isHidden() || communitySecurity.isModeratorOrAdminForCommunity(d.getCommunity(), auth))
                .filter(d -> communitySecurity.canAccessCommunityContent(d.getCommunity(), auth))
                .filter(d -> category == null || category.isBlank()
                        || d.getCategory().equalsIgnoreCase(category.trim()))
                .filter(d -> parsedType == null || d.getDiscussionType() == parsedType)
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Page<DiscussionResponse> getPaged(
            String category, Long communityId, String type, Pageable pageable) {
        List<DiscussionResponse> all = getAll(category, communityId, type);
        int start = (int) Math.min(pageable.getOffset(), all.size());
        int end = Math.min(start + pageable.getPageSize(), all.size());
        return new PageImpl<>(all.subList(start, end), pageable, all.size());
    }

    @Transactional(readOnly = true)
    public DiscussionResponse getById(Long id) {
        Discussion d = findOrThrow(id);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        communitySecurity.requireCommunityMemberAccess(d.getCommunity());
        if (d.isHidden() && !communitySecurity.isModeratorOrAdminForCommunity(d.getCommunity(), auth)) {
            throw new ResourceNotFoundException("Discussion not found");
        }
        return toResponse(d);
    }

    @Transactional
    public DiscussionResponse update(Long id, UpdateDiscussionRequest request) {
        Discussion d = findOrThrow(id);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isModOrAdmin = communitySecurity.isModeratorOrAdminForCommunity(d.getCommunity(), auth);
        boolean isAuthor = d.getUser() != null && auth != null
                && d.getUser().getEmail().equalsIgnoreCase(auth.getName());

        if (!isAuthor && !isModOrAdmin) {
            throw new AccessDeniedException("You do not have permission to update this discussion");
        }
        if (d.isLocked()) {
            throw new IllegalStateException("Discussion is locked and cannot be edited");
        }

        if (request.getTitle() != null) {
            if (request.getTitle().isBlank()) {
                throw new IllegalArgumentException("Title cannot be blank");
            }
            d.setTitle(request.getTitle().trim());
        }
        if (request.getBody() != null) {
            if (request.getBody().isBlank()) {
                throw new IllegalArgumentException("Body cannot be blank");
            }
            d.setBody(request.getBody().trim());
        }
        if (request.getCategory() != null && !request.getCategory().isBlank()) {
            d.setCategory(request.getCategory().trim());
        }
        if (request.getTags() != null) {
            d.setTags(tagsToString(request.getTags()));
        }
        if (request.getDiscussionType() != null && !request.getDiscussionType().isBlank()) {
            d.setDiscussionType(parseDiscussionType(request.getDiscussionType()));
        }
        d.setUpdatedAt(LocalDateTime.now());
        return toResponse(discussionRepo.save(d));
    }

    @Transactional
    public void delete(Long id) {
        Discussion d = findOrThrow(id);
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean isModOrAdmin = communitySecurity.isModeratorOrAdminForCommunity(d.getCommunity(), auth);
        boolean isAuthor = d.getUser() != null && auth != null
                && d.getUser().getEmail().equalsIgnoreCase(auth.getName());

        if (!isAuthor && !isModOrAdmin) {
            throw new AccessDeniedException("You do not have permission to delete this discussion");
        }
        if (d.isLocked() && !isModOrAdmin) {
            throw new IllegalStateException("Locked discussions can only be deleted by a moderator or administrator");
        }
        discussionRepo.delete(d);
    }

    @Transactional
    public DiscussionResponse lock(Long id) {
        Discussion d = findOrThrow(id);
        communitySecurity.requireModerationScope(d.getCommunity());
        User actor = currentUser();
        d.setLocked(true);
        d.setLockedBy(actor);
        d.setLockedAt(LocalDateTime.now());
        d.setUpdatedAt(LocalDateTime.now());
        Discussion saved = discussionRepo.save(d);
        notifyDiscussionAuthor(saved, actor != null ? actor.getUserId() : null,
                "Your discussion \"" + saved.getTitle() + "\" was locked by a moderator",
                "DISCUSSION_LOCKED", "Discussion Locked");
        return toResponse(saved);
    }

    @Transactional
    public DiscussionResponse unlock(Long id) {
        Discussion d = findOrThrow(id);
        communitySecurity.requireModerationScope(d.getCommunity());
        d.setLocked(false);
        d.setLockedBy(null);
        d.setLockedAt(null);
        d.setUpdatedAt(LocalDateTime.now());
        Discussion saved = discussionRepo.save(d);
        notifyDiscussionAuthor(saved, currentActorIdOrNull(),
                "Your discussion \"" + saved.getTitle() + "\" was unlocked by a moderator",
                "DISCUSSION_UNLOCKED", "Discussion Unlocked");
        return toResponse(saved);
    }

    @Transactional
    public DiscussionResponse highlight(Long id, HighlightDiscussionRequest request) {
        Discussion d = findOrThrow(id);
        communitySecurity.requireModerationScope(d.getCommunity());
        User actor = currentUser();
        boolean highlight = request == null || request.isHighlighted();
        d.setHighlighted(highlight);
        d.setHighlightedBy(highlight ? actor : null);
        if (request != null && request.getExpertAdvice() != null) {
            d.setExpertAdvice(request.getExpertAdvice());
        } else if (highlight && d.getDiscussionType() == DiscussionType.ADVICE) {
            d.setExpertAdvice(true);
        }
        d.setUpdatedAt(LocalDateTime.now());
        Discussion saved = discussionRepo.save(d);
        if (highlight) {
            notifyDiscussionAuthor(saved, actor != null ? actor.getUserId() : null,
                    "Your discussion \"" + saved.getTitle() + "\" was highlighted by a moderator",
                    "DISCUSSION_HIGHLIGHTED", "Discussion Highlighted");
        }
        return toResponse(saved);
    }

    @Transactional
    public DiscussionResponse setExpertAdvice(Long id, boolean expertAdvice) {
        Discussion d = findOrThrow(id);
        communitySecurity.requireModerationScope(d.getCommunity());
        d.setExpertAdvice(expertAdvice);
        if (expertAdvice && d.getDiscussionType() == DiscussionType.DISCUSSION) {
            d.setDiscussionType(DiscussionType.ADVICE);
        }
        d.setUpdatedAt(LocalDateTime.now());
        Discussion saved = discussionRepo.save(d);
        if (expertAdvice) {
            notifyDiscussionAuthor(saved, currentActorIdOrNull(),
                    "Your discussion \"" + saved.getTitle() + "\" was tagged as expert advice",
                    "EXPERT_ADVICE", "Expert Advice Tagged");
        }
        return toResponse(saved);
    }

    private Long currentActorIdOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            return null;
        }
        return userRepo.findByEmail(auth.getName()).map(User::getUserId).orElse(null);
    }

    private void notifyDiscussionAuthor(Discussion discussion, Long actorId, String message, String eventType, String subject) {
        if (notificationService == null || discussion.getUser() == null) {
            return;
        }
        Long authorId = discussion.getUser().getUserId();
        if (authorId != null && !authorId.equals(actorId)) {
            notificationService.notifyUserSafe(
                    authorId,
                    message,
                    eventType,
                    "DISCUSSION",
                    discussion.getId(),
                    subject);
        }
    }

    /** Called when a reply comment is added to a discussion. */
    @Transactional
    public void incrementReplies(Long id) {
        Discussion d = findOrThrow(id);
        d.setReplies((d.getReplies() != null ? d.getReplies() : 0) + 1);
        discussionRepo.save(d);
    }

    public DiscussionResponse toResponse(Discussion d) {
        return new DiscussionResponse(
                d.getId(),
                d.getTitle(),
                d.getBody(),
                d.getCategory(),
                stringToTags(d.getTags()),
                d.getReplies(),
                d.getCreatedAt(),
                d.getUser() != null ? d.getUser().getEmail() : null,
                d.getCommunity() != null ? d.getCommunity().getCommunityId() : null,
                d.isHidden(),
                d.getDiscussionType() != null ? d.getDiscussionType().name() : DiscussionType.DISCUSSION.name(),
                d.isLocked(),
                d.getLockedBy() != null ? d.getLockedBy().getEmail() : null,
                d.getLockedAt(),
                d.isHighlighted(),
                d.getHighlightedBy() != null ? d.getHighlightedBy().getEmail() : null,
                d.isExpertAdvice(),
                d.getUpdatedAt());
    }

    private Discussion findOrThrow(Long id) {
        return discussionRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Discussion not found"));
    }

    private User currentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepo.findByEmail(auth.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private DiscussionType parseDiscussionType(String raw) {
        if (raw == null || raw.isBlank()) {
            return DiscussionType.DISCUSSION;
        }
        try {
            return DiscussionType.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid discussion type: " + raw);
        }
    }

    private String tagsToString(List<String> tags) {
        if (tags == null || tags.isEmpty()) return null;
        return tags.stream()
                .map(t -> t.trim().toLowerCase())
                .filter(t -> !t.isBlank())
                .limit(5)
                .collect(Collectors.joining(","));
    }

    private List<String> stringToTags(String tags) {
        if (tags == null || tags.isBlank()) return Collections.emptyList();
        return Arrays.asList(tags.split(","));
    }
}
