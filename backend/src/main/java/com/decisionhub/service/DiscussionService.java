package com.decisionhub.service;

import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.User;
import com.decisionhub.repository.DiscussionRepository;
import com.decisionhub.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DiscussionService {

    private final DiscussionRepository discussionRepo;
    private final UserRepository userRepo;

    public DiscussionService(DiscussionRepository discussionRepo, UserRepository userRepo) {
        this.discussionRepo = discussionRepo;
        this.userRepo = userRepo;
    }

    @Transactional
    public DiscussionResponse create(DiscussionRequest request) {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("User not found"));

        Discussion d = new Discussion();
        d.setUser(user);
        d.setTitle(request.getTitle().trim());
        d.setBody(request.getBody().trim());
        d.setCategory(request.getCategory().trim());
        d.setTags(tagsToString(request.getTags()));
        d.setReplies(0);

        return toResponse(discussionRepo.save(d));
    }

    @Transactional(readOnly = true)
    public List<DiscussionResponse> getAll(String category) {
        List<Discussion> list = (category != null && !category.isBlank())
                ? discussionRepo.findByCategoryOrderByCreatedAtDesc(category)
                : discussionRepo.findAllByOrderByCreatedAtDesc();
        return list.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public DiscussionResponse getById(Long id) {
        return toResponse(findOrThrow(id));
    }

    /** Called when a reply comment is added to a discussion. */
    @Transactional
    public void incrementReplies(Long id) {
        Discussion d = findOrThrow(id);
        d.setReplies(d.getReplies() + 1);
        discussionRepo.save(d);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private Discussion findOrThrow(Long id) {
        return discussionRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discussion not found"));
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

    private DiscussionResponse toResponse(Discussion d) {
        return new DiscussionResponse(
                d.getId(),
                d.getTitle(),
                d.getBody(),
                d.getCategory(),
                stringToTags(d.getTags()),
                d.getReplies(),
                d.getCreatedAt(),
                d.getUser().getEmail());
    }
}
