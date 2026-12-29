package com.decisionhub.controller;

import com.decisionhub.dto.CommunityRequest;
import com.decisionhub.dto.CommunityResponse;
import com.decisionhub.entity.User;
import com.decisionhub.service.CommunityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/communities")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityService communityService;

    public record Invite(@jakarta.validation.constraints.NotBlank
                         @jakarta.validation.constraints.Email String email) {}

    @PostMapping("/{id}/invitations")
    @ResponseStatus(org.springframework.http.HttpStatus.ACCEPTED)
    public void invite(@PathVariable UUID id, @Valid @RequestBody Invite invite,
                       @AuthenticationPrincipal User actor) {
        communityService.invite(id, actor.getId(), invite.email().trim());
    }

    @GetMapping
    public ResponseEntity<List<CommunityResponse>> getCommunities(
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                communityService.getCommunities(user.getId())
        );
    }

    @PostMapping
    public ResponseEntity<CommunityResponse> createCommunity(
            @Valid @RequestBody CommunityRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.status(201).body(
                communityService.createCommunity(
                        request, user.getId()
                )
        );
    }

    @PostMapping("/{id}/join")
    public ResponseEntity<CommunityResponse> joinCommunity(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                communityService.joinCommunity(id, user.getId())
        );
    }

    @DeleteMapping("/{id}/leave")
    public ResponseEntity<CommunityResponse> leaveCommunity(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                communityService.leaveCommunity(id, user.getId())
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCommunity(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        communityService.deleteCommunity(id, user.getId());

        return ResponseEntity.noContent().build();
    }
}