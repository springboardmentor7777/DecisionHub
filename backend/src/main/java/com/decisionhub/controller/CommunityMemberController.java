package com.decisionhub.controller;

import com.decisionhub.entity.CommunityMember;
import com.decisionhub.repository.CommunityMemberRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/communities/{communityId}/members")
@RequiredArgsConstructor
public class CommunityMemberController {

    private final CommunityMemberRepository memberRepository;
    private final com.decisionhub.service.BoardAccess access;

    // GET all members of a community
    @GetMapping
    public ResponseEntity<List<CommunityMember>> getMembers(@PathVariable UUID communityId) {
        return ResponseEntity.ok(memberRepository.findByCommunityId(communityId));
    }

    // POST add a member (Moderator/Admin only)
    @PostMapping
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    public ResponseEntity<CommunityMember> addMember(
            @PathVariable UUID communityId,
            @RequestBody Map<String, String> request,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.decisionhub.entity.User actor) {

        access.requireModerator(actor, communityId);
        UUID userId = UUID.fromString(request.get("userId"));
        CommunityMember member = CommunityMember.builder()
                .communityId(communityId)
                .userId(userId)
                .role("MEMBER")
                .joinedAt(LocalDateTime.now())
                .build();
        return ResponseEntity.ok(memberRepository.save(member));
    }

    // DELETE remove a member (Moderator/Admin only)
    @DeleteMapping("/{userId}")
    @PreAuthorize("hasAnyRole('COMMUNITY_MODERATOR', 'ADMINISTRATOR')")
    @Transactional
    public ResponseEntity<?> removeMember(
            @PathVariable UUID communityId,
            @PathVariable UUID userId,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.decisionhub.entity.User actor) {
        access.requireModerator(actor, communityId);
        memberRepository.deleteByCommunityIdAndUserId(communityId, userId);
        return ResponseEntity.ok("Member removed");
    }
}