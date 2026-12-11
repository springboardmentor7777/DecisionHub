package com.decisionhub.controller;

import com.decisionhub.dto.CommunityMemberResponse;
import com.decisionhub.dto.CommunityMembershipStatusResponse;
import com.decisionhub.dto.CommunityRequest;
import com.decisionhub.dto.CommunityResponse;
import com.decisionhub.dto.UpdateMemberRoleRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityMember;
import com.decisionhub.service.CommunityService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/communities")
public class CommunityController {

    private final CommunityService communityService;

    public CommunityController(CommunityService communityService) {
        this.communityService = communityService;
    }

    // POST /api/communities
    @PostMapping
    public ResponseEntity<CommunityResponse> createCommunity(
            @Valid @RequestBody CommunityRequest request) {

        String category = request.getCategory();
        boolean requiresApproval = Boolean.TRUE.equals(request.getRequiresApproval());
        Community community = (!requiresApproval
                && (category == null || category.isBlank() || "General".equalsIgnoreCase(category.trim())))
                ? communityService.createCommunity(request.getCommunityName(), request.getDescription())
                : (requiresApproval
                        ? communityService.createCommunity(
                                request.getCommunityName(), request.getDescription(), category, true)
                        : communityService.createCommunity(
                                request.getCommunityName(), request.getDescription(), category));

        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(community));
    }

    // GET /api/communities
    @GetMapping
    public ResponseEntity<List<CommunityResponse>> getAllCommunities(
            @RequestParam(required = false) String category) {
        List<Community> communities = category == null || category.isBlank()
                ? communityService.getAllCommunities()
                : communityService.getCommunitiesByCategory(category);
        List<CommunityResponse> list = communities
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
        return ResponseEntity.ok(list);
    }

    // GET /api/communities/{id}
    @GetMapping("/{id}")
    public ResponseEntity<CommunityResponse> getCommunityById(@PathVariable Long id) {
        return ResponseEntity.ok(toResponse(communityService.getCommunityById(id)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("@communitySecurity.canModerate(#id, authentication)")
    public ResponseEntity<CommunityResponse> updateCommunity(@PathVariable Long id,
            @Valid @RequestBody CommunityRequest request) {
        Community updated = communityService.updateCommunity(id,
                request.getCommunityName(), request.getDescription(),
                request.getCategory(), request.getRequiresApproval());
        return ResponseEntity.ok(toResponse(updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("@communitySecurity.canManageCommunity(#id, authentication)")
    public ResponseEntity<Void> deleteCommunity(@PathVariable Long id) {
        communityService.deleteCommunity(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/members/me")
    public ResponseEntity<CommunityMemberResponse> joinCommunity(@PathVariable Long id) {
        CommunityMember member = communityService.joinCommunity(id);
        return ResponseEntity.ok(toMemberResponse(member));
    }

    @PostMapping("/{id}/join-requests")
    public ResponseEntity<CommunityMemberResponse> requestJoinCommunity(@PathVariable Long id) {
        CommunityMember member = communityService.joinCommunity(id);
        return ResponseEntity.status(HttpStatus.CREATED).body(toMemberResponse(member));
    }

    @GetMapping("/{id}/members/me/status")
    public ResponseEntity<CommunityMembershipStatusResponse> getMyMembershipStatus(@PathVariable Long id) {
        return ResponseEntity.ok(communityService.getMyMembershipStatus(id));
    }

    @DeleteMapping("/{id}/members/me")
    public ResponseEntity<Void> leaveCommunity(@PathVariable Long id) {
        communityService.leaveCommunity(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<CommunityMemberResponse>> getMembers(
            @PathVariable Long id,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(communityService.getCommunityMemberships(id, status).stream()
                .map(this::toMemberResponse)
                .toList());
    }

    @GetMapping("/{id}/moderators")
    public ResponseEntity<List<CommunityMemberResponse>> getModerators(@PathVariable Long id) {
        return ResponseEntity.ok(communityService.getCommunityModerators(id).stream()
                .map(this::toMemberResponse)
                .toList());
    }

    @PatchMapping("/{id}/members/{userId}/approve")
    @PreAuthorize("@communitySecurity.canModerate(#id, authentication)")
    public ResponseEntity<CommunityMemberResponse> approveMember(
            @PathVariable Long id, @PathVariable Long userId) {
        return ResponseEntity.ok(toMemberResponse(communityService.approveMember(id, userId)));
    }

    @PatchMapping("/{id}/members/{userId}/reject")
    @PreAuthorize("@communitySecurity.canModerate(#id, authentication)")
    public ResponseEntity<CommunityMemberResponse> rejectMember(
            @PathVariable Long id, @PathVariable Long userId) {
        return ResponseEntity.ok(toMemberResponse(communityService.rejectMember(id, userId)));
    }

    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("@communitySecurity.canModerate(#id, authentication)")
    public ResponseEntity<CommunityMemberResponse> removeMember(
            @PathVariable Long id, @PathVariable Long userId) {
        return ResponseEntity.ok(toMemberResponse(communityService.removeMember(id, userId)));
    }

    @PatchMapping("/{id}/members/{userId}/role")
    @PreAuthorize("@communitySecurity.canManageCommunity(#id, authentication)")
    public ResponseEntity<CommunityMemberResponse> updateMemberRole(
            @PathVariable Long id,
            @PathVariable Long userId,
            @Valid @RequestBody UpdateMemberRoleRequest request) {
        return ResponseEntity.ok(toMemberResponse(
                communityService.updateMemberRole(id, userId, request.getRole())));
    }

    private CommunityResponse toResponse(Community c) {
        return new CommunityResponse(
                c.getCommunityId(),
                c.getCommunityName(),
                c.getDescription(),
                c.getCategory(),
                c.getCreatedBy() != null ? c.getCreatedBy().getEmail() : null,
                c.getCreatedAt(),
                c.isRequiresApproval());
    }

    private CommunityMemberResponse toMemberResponse(CommunityMember m) {
        return new CommunityMemberResponse(
                m.getUser().getUserId(),
                m.getUser().getFullName(),
                m.getUser().getEmail(),
                m.getRole() != null ? m.getRole().name() : null,
                m.getStatus() != null ? m.getStatus().name() : null,
                m.getJoinedAt(),
                m.getReviewedBy() != null ? m.getReviewedBy().getEmail() : null,
                m.getReviewedAt());
    }
}
