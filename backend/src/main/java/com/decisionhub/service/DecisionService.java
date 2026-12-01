
package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageImpl;
import org.springframework.stereotype.Service;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.decisionhub.security.DecisionAccess;

@Service
public class DecisionService {

    private final DecisionRepository decisionRepository;
    private final UserRepository userRepository;
    private final CommunityRepository communityRepository;

    public DecisionService(
            DecisionRepository decisionRepository,
            UserRepository userRepository,
            CommunityRepository communityRepository) {
        this.decisionRepository = decisionRepository;
        this.userRepository = userRepository;
        this.communityRepository = communityRepository;
    }

    public Decision createDecision(
            String title,
            String description,
            Long communityId,
            String pollType,
            String visibility,
            LocalDateTime endsAt) {

        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        User creator = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("User not found"));

        // Validate poll type
        java.util.List<String> validPollTypes = java.util.List.of("SINGLE_CHOICE", "MULTIPLE_CHOICE", "RATING");
        if (pollType != null && !validPollTypes.contains(pollType)) {
            throw new IllegalArgumentException("Invalid poll type: " + pollType);
        }
        // Validate visibility (now includes ANONYMOUS via V3 migration)
        java.util.List<String> validVisibilities = java.util.List.of("PUBLIC", "PRIVATE", "ANONYMOUS");
        if (visibility != null && !validVisibilities.contains(visibility)) {
            throw new IllegalArgumentException("Invalid visibility: " + visibility);
        }

        Decision decision = new Decision();
        decision.setTitle(title);
        decision.setDescription(description);
        decision.setCreatedBy(creator);
        decision.setPollType(pollType != null ? pollType : "SINGLE_CHOICE");
        decision.setVisibility(visibility != null ? visibility : "PUBLIC");
        decision.setEndsAt(endsAt);
        decision.setCreatedAt(LocalDateTime.now());

        if (communityId != null) {
            Community community = communityRepository.findById(communityId)
                    .orElseThrow(() -> new IllegalArgumentException("Community not found"));
            decision.setCommunity(community);
        }

        return decisionRepository.save(decision);
    }

    // B10 — Pageable overload, filtered with the same visibility rule as the list API.
    @Transactional(readOnly = true)
    public Page<Decision> getAllDecisions(Pageable pageable) {
        List<Decision> visible = decisionRepository.findAll().stream()
                .filter(DecisionAccess::canView).toList();
        int start = (int) Math.min(pageable.getOffset(), visible.size());
        int end = Math.min(start + pageable.getPageSize(), visible.size());
        return new PageImpl<>(visible.subList(start, end), pageable, visible.size());
    }

    @Transactional(readOnly = true)
    public List<Decision> getAllDecisions() {
        return decisionRepository.findAll().stream()
                .filter(DecisionAccess::canView)
                .collect(java.util.stream.Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Decision getDecisionById(Long id) {
        Decision decision = decisionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Decision not found"));
        DecisionAccess.requireView(decision);
        return decision;
    }

    public Decision updateDecision(Long id, String title, String description,
                                   String status, String visibility,
                                   LocalDateTime endsAt) {
        Decision decision = decisionRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found"));

        // D1 — Ownership check: only the creator may update this decision.
        String currentEmail = SecurityContextHolder.getContext()
                .getAuthentication().getName();
        if (decision.getCreatedBy() == null
                || !decision.getCreatedBy().getEmail().equals(currentEmail)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "You are not the owner of this decision");
        }

        if (title != null && !title.isBlank()) {
            decision.setTitle(title);
        }
        if (description != null) {
            decision.setDescription(description);
        }
        if (status != null && !status.isBlank()) {
            decision.setStatus(status);
        }
        if (visibility != null && !visibility.isBlank()) {
            decision.setVisibility(visibility);
        }
        if (endsAt != null) {
            decision.setEndsAt(endsAt);
        }

        return decisionRepository.save(decision);
    }
    @Transactional
    public void deleteDecision(Long id) {
        Decision decision = decisionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Decision not found"));

        String currentEmail = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        if (decision.getCreatedBy() == null
                || !decision.getCreatedBy().getEmail().equals(currentEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not the owner of this decision");
        }

        decisionRepository.delete(decision);
    }
}
