package com.decisionhub.controller;

import com.decisionhub.dto.DecisionRequest;
import com.decisionhub.dto.DecisionResponse;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.entity.Decision;
import com.decisionhub.entity.User;
import com.decisionhub.service.DecisionService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/decisions")
@RequiredArgsConstructor
public class DecisionController {

    private final DecisionService decisionService;
    private final DecisionRepository decisionRepository;
    private final com.decisionhub.service.BoardAccess access;

    // Create decision
    @PostMapping
    public ResponseEntity<DecisionResponse> createDecision(
            @Valid @RequestBody DecisionRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.status(201).body(
                decisionService.createDecision(
                        request, user.getId()));
    }

    // Get accessible decisions
    @GetMapping
    public ResponseEntity<List<DecisionResponse>> getDecisions(
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                decisionService.getDecisions(user.getId()));
    }

    // Get single decision
    @GetMapping("/{id}")
    public ResponseEntity<DecisionResponse> getDecision(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                decisionService.getDecision(id, user.getId()));
    }

    // Update decision
    @PutMapping("/{id}")
    public ResponseEntity<DecisionResponse> updateDecision(
            @PathVariable UUID id,
            @Valid @RequestBody DecisionRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                decisionService.updateDecision(
                        id, request, user.getId()));
    }

    // Delete decision
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDecision(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        decisionService.deleteDecision(id, user.getId());

        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/lock")
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    public ResponseEntity<?> lockDecision(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        Decision decision = decisionRepository.findById(id).orElseThrow(
                () -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Decision not found"));

        // Moderators may only lock discussions in their own communities
        access.requireModerator(user, decision.getCommunityId());

        decision.setLocked(true);
        decisionRepository.save(decision);
        return ResponseEntity.ok("Decision locked");
    }
}