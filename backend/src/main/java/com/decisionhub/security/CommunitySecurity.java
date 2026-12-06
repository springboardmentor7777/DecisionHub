package com.decisionhub.security;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.CommunityMemberRepository;
import com.decisionhub.repository.CommunityRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Reusable community-level authorization service.
 * Enforces:
 * - Global ADMIN has moderation access across all communities.
 * - Community creator is automatically a moderator of their community.
 * - Approved MODERATOR members can moderate only their assigned community.
 * - Normal USERs and moderators from other communities are rejected with 403.
 */
@Service("communitySecurity")
public class CommunitySecurity {

    private final CommunityRepository communityRepository;
    private final CommunityMemberRepository communityMemberRepository;

    public CommunitySecurity(
            CommunityRepository communityRepository,
            CommunityMemberRepository communityMemberRepository) {
        this.communityRepository = communityRepository;
        this.communityMemberRepository = communityMemberRepository;
    }

    public boolean isAdmin(Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return false;
        }
        return authentication.getAuthorities().stream()
                .anyMatch(auth -> "ROLE_ADMIN".equalsIgnoreCase(auth.getAuthority()));
    }

    public boolean isCreator(Long communityId, String email) {
        if (communityId == null || email == null) {
            return false;
        }
        Community community = findCommunityOrThrow(communityId);
        return community.getCreatedBy() != null
                && email.equalsIgnoreCase(community.getCreatedBy().getEmail());
    }

    public boolean isCommunityModerator(Long communityId, String email) {
        if (communityId == null || email == null) {
            return false;
        }
        if (isCreator(communityId, email)) {
            return true;
        }
        return communityMemberRepository
                .existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndRoleAndStatus(
                        communityId, email, CommunityRole.MODERATOR, MembershipStatus.APPROVED);
    }

    public boolean isApprovedMember(Long communityId, String email) {
        if (communityId == null || email == null) {
            return false;
        }
        if (isCreator(communityId, email)) {
            return true;
        }
        return communityMemberRepository
                .existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndStatus(
                        communityId, email, MembershipStatus.APPROVED);
    }

    /**
     * Used by @PreAuthorize and service-layer guards for community moderation actions.
     */
    public boolean canModerate(Long communityId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return false;
        }
        findCommunityOrThrow(communityId);
        if (isAdmin(authentication)) {
            return true;
        }
        return isCommunityModerator(communityId, authentication.getName());
    }

    /**
     * Used when assigning/revoking moderator roles or deleting a community.
     */
    public boolean canManageCommunity(Long communityId, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return false;
        }
        findCommunityOrThrow(communityId);
        if (isAdmin(authentication)) {
            return true;
        }
        return isCreator(communityId, authentication.getName());
    }

    public void requireModeratorOrAdmin(Long communityId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!canModerate(communityId, authentication)) {
            throw new AccessDeniedException(
                    "Moderator or administrator privileges required for this community");
        }
    }

    public void requireCreatorOrAdmin(Long communityId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!canManageCommunity(communityId, authentication)) {
            throw new AccessDeniedException(
                    "Only the community creator or an administrator can perform this action");
        }
    }

    public java.util.Set<Long> getModeratedCommunityIds(String email) {
        java.util.Set<Long> ids = new java.util.LinkedHashSet<>();
        if (email == null || email.isBlank()) {
            return ids;
        }
        communityRepository.findByCreatedBy_EmailIgnoreCase(email)
                .forEach(c -> ids.add(c.getCommunityId()));
        communityMemberRepository
                .findByUser_EmailIgnoreCaseAndRoleAndStatus(
                        email, CommunityRole.MODERATOR, MembershipStatus.APPROVED)
                .forEach(m -> {
                    if (m.getCommunity() != null) {
                        ids.add(m.getCommunity().getCommunityId());
                    }
                });
        return ids;
    }

    public void requireAnyModeratorOrAdmin() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!isAuthenticated(authentication)) {
            throw new AccessDeniedException("Authentication required");
        }
        if (isAdmin(authentication)) {
            return;
        }
        if (getModeratedCommunityIds(authentication.getName()).isEmpty()) {
            throw new AccessDeniedException("Moderator or administrator privileges required");
        }
    }

    public boolean canAccessCommunityContent(Community community, Authentication authentication) {
        if (community == null) {
            return true;
        }
        if (!isAuthenticated(authentication)) {
            return false;
        }
        if (isAdmin(authentication)) {
            return true;
        }
        if (!community.isRequiresApproval()) {
            return true;
        }
        return isApprovedMember(community.getCommunityId(), authentication.getName());
    }

    public void requireCommunityMemberAccess(Community community) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!canAccessCommunityContent(community, authentication)) {
            throw new AccessDeniedException(
                    "Approved community membership is required to access this community's discussions");
        }
    }

    public boolean isModeratorOrAdminForCommunity(Community community, Authentication authentication) {
        if (!isAuthenticated(authentication)) {
            return false;
        }
        if (isAdmin(authentication)) {
            return true;
        }
        if (community == null) {
            return false;
        }
        return isCommunityModerator(community.getCommunityId(), authentication.getName());
    }

    public void requireModerationScope(Community community) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!isAuthenticated(authentication)) {
            throw new AccessDeniedException("Authentication required");
        }
        if (isAdmin(authentication)) {
            return;
        }
        if (community == null) {
            throw new AccessDeniedException(
                    "Administrator privileges are required to moderate non-community content");
        }
        requireModeratorOrAdmin(community.getCommunityId());
    }

    private Community findCommunityOrThrow(Long communityId) {
        return communityRepository.findById(communityId)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
    }

    private boolean isAuthenticated(Authentication authentication) {
        return authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken);
    }
}
