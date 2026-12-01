package com.decisionhub.controller;

import com.decisionhub.dto.CommunityRequest;
import com.decisionhub.dto.CommunityResponse;
import com.decisionhub.dto.CommunityMemberResponse;
import com.decisionhub.entity.Community;
import com.decisionhub.service.CommunityService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
        Community community = category == null || category.isBlank() || "General".equalsIgnoreCase(category.trim())
                ? communityService.createCommunity(request.getCommunityName(), request.getDescription())
                : communityService.createCommunity(
                        request.getCommunityName(), request.getDescription(), category);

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
    public ResponseEntity<CommunityResponse> updateCommunity(@PathVariable Long id,
            @Valid @RequestBody CommunityRequest request) {
        return ResponseEntity.ok(toResponse(communityService.updateCommunity(id,
                request.getCommunityName(), request.getDescription(), request.getCategory())));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCommunity(@PathVariable Long id) {
        communityService.deleteCommunity(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/members/me")
    public ResponseEntity<Void> joinCommunity(@PathVariable Long id) {
        communityService.joinCommunity(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/members/me")
    public ResponseEntity<Void> leaveCommunity(@PathVariable Long id) {
        communityService.leaveCommunity(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<CommunityMemberResponse>> getMembers(@PathVariable Long id) {
        return ResponseEntity.ok(communityService.getCommunityMembers(id).stream()
                .map(u -> new CommunityMemberResponse(u.getUserId(), u.getFullName(), u.getEmail())).toList());
    }

    private CommunityResponse toResponse(Community c) {
        return new CommunityResponse(
                c.getCommunityId(),
                c.getCommunityName(),
                c.getDescription(),
                c.getCategory(),
                c.getCreatedBy() != null ? c.getCreatedBy().getEmail() : null,
                c.getCreatedAt());
    }
}
