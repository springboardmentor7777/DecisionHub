package com.decisionhub.service;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityMember;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.CommunityMemberRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.security.CommunitySecurity;
import com.decisionhub.dto.CommunityMembershipStatusResponse;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.lang.Nullable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class CommunityService {

    private final CommunityRepository communityRepository;
    private final UserRepository userRepository;
    private final CommunityMemberRepository communityMemberRepository;
    private final CommunitySecurity communitySecurity;
    @Nullable
    private final NotificationService notificationService;

    public CommunityService(
            CommunityRepository communityRepository,
            UserRepository userRepository,
            CommunityMemberRepository communityMemberRepository,
            CommunitySecurity communitySecurity) {
        this(communityRepository, userRepository, communityMemberRepository, communitySecurity, null);
    }

    @Autowired
    public CommunityService(
            CommunityRepository communityRepository,
            UserRepository userRepository,
            CommunityMemberRepository communityMemberRepository,
            CommunitySecurity communitySecurity,
            @Nullable NotificationService notificationService) {
        this.communityRepository = communityRepository;
        this.userRepository = userRepository;
        this.communityMemberRepository = communityMemberRepository;
        this.communitySecurity = communitySecurity;
        this.notificationService = notificationService;
    }

    public Community createCommunity(String name, String description) {
        return createCommunity(name, description, "General", false);
    }

    public Community createCommunity(String name, String description, String category) {
        return createCommunity(name, description, category, false);
    }

    @Transactional
    public Community createCommunity(
            String name, String description, String category, boolean requiresApproval) {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalStateException("User is not authenticated");
        }

        User creator = userRepository.findByEmail(
                authentication.getName()
        ).orElseThrow(() -> new IllegalStateException(
                "User not found"));

        LocalDateTime now = LocalDateTime.now();

        Community community = new Community();
        community.setCommunityName(name);
        community.setDescription(description);
        community.setCategory(category == null || category.isBlank() ? "General" : category.trim());
        community.setRequiresApproval(requiresApproval);
        community.setCreatedBy(creator);
        community.setCreatedAt(now);

        Community saved = communityRepository.save(community);

        // Automatically register creator as an approved MODERATOR for this community
        // without granting global ROLE_MODERATOR on the User entity.
        CommunityMember creatorMembership = new CommunityMember(
                saved, creator, CommunityRole.MODERATOR, MembershipStatus.APPROVED);
        creatorMembership.setJoinedAt(now);
        creatorMembership.setReviewedBy(creator);
        creatorMembership.setReviewedAt(now);
        communityMemberRepository.save(creatorMembership);

        return saved;
    }

    // B10 — Pageable overload for scalable list retrieval
    public Page<Community> getAllCommunities(Pageable pageable) {
        return communityRepository.findAll(pageable);
    }

    public List<Community> getAllCommunities() {
        return communityRepository.findAll();
    }

    public List<Community> getCommunitiesByCategory(String category) {
        if (category == null || category.isBlank()) return getAllCommunities();
        return communityRepository.findByCategoryIgnoreCase(category.trim());
    }

    public Community getCommunityById(Long id) {
        return communityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
    }

    @Transactional
    public Community updateCommunity(Long id, String name, String description, String category) {
        return updateCommunity(id, name, description, category, null);
    }

    @Transactional
    public Community updateCommunity(
            Long id, String name, String description, String category, Boolean requiresApproval) {
        Community community = getCommunityById(id);
        communitySecurity.requireModeratorOrAdmin(id);
        if (name != null && !name.isBlank()) community.setCommunityName(name.trim());
        if (description != null) community.setDescription(description);
        if (category != null && !category.isBlank()) community.setCategory(category.trim());
        if (requiresApproval != null) community.setRequiresApproval(requiresApproval);
        return communityRepository.save(community);
    }

    @Transactional
    public void deleteCommunity(Long id) {
        Community community = getCommunityById(id);
        communitySecurity.requireCreatorOrAdmin(id);
        communityRepository.delete(community);
    }

    @Transactional
    public CommunityMember joinCommunity(Long id) {
        Community community = getCommunityById(id);
        User user = currentUser();

        CommunityMember existing = communityMemberRepository
                .findByCommunity_CommunityIdAndUser_UserId(id, user.getUserId())
                .orElse(null);

        boolean isCreator = community.getCreatedBy() != null
                && community.getCreatedBy().getUserId().equals(user.getUserId());

        if (existing != null) {
            if (existing.getStatus() == MembershipStatus.APPROVED) {
                return existing;
            }
            if (existing.getStatus() == MembershipStatus.PENDING) {
                return existing;
            }
            // Previously REJECTED or REMOVED
            existing.setRole(isCreator ? CommunityRole.MODERATOR : CommunityRole.MEMBER);
            existing.setStatus(isCreator || !community.isRequiresApproval()
                    ? MembershipStatus.APPROVED
                    : MembershipStatus.PENDING);
            existing.setJoinedAt(LocalDateTime.now());
            existing.setReviewedBy(isCreator ? user : null);
            existing.setReviewedAt(isCreator ? LocalDateTime.now() : null);
            return communityMemberRepository.save(existing);
        }

        CommunityRole initialRole = isCreator ? CommunityRole.MODERATOR : CommunityRole.MEMBER;
        MembershipStatus initialStatus = (isCreator || !community.isRequiresApproval())
                ? MembershipStatus.APPROVED
                : MembershipStatus.PENDING;

        CommunityMember membership = new CommunityMember(community, user, initialRole, initialStatus);
        if (isCreator) {
            membership.setReviewedBy(user);
            membership.setReviewedAt(membership.getJoinedAt());
        }
        return communityMemberRepository.save(membership);
    }

    @Transactional(readOnly = true)
    public CommunityMembershipStatusResponse getMyMembershipStatus(Long id) {
        getCommunityById(id);
        User user = currentUser();
        return communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(id, user.getUserId())
                .map(member -> new CommunityMembershipStatusResponse(
                        member.getStatus().name(), member.getRole().name()))
                .orElseGet(() -> new CommunityMembershipStatusResponse("NOT_MEMBER", null));
    }

    @Transactional
    public void leaveCommunity(Long id) {
        Community community = getCommunityById(id);
        User user = currentUser();
        if (community.getCreatedBy() != null
                && community.getCreatedBy().getUserId().equals(user.getUserId())) {
            throw new IllegalStateException("Community creator cannot leave their own community");
        }
        communityMemberRepository.findByCommunity_CommunityIdAndUser_UserId(id, user.getUserId())
                .ifPresent(communityMemberRepository::delete);
    }

    @Transactional(readOnly = true)
    public List<User> getCommunityMembers(Long id) {
        getCommunityById(id);
        return communityMemberRepository
                .findByCommunity_CommunityIdAndStatusOrderByJoinedAtAsc(id, MembershipStatus.APPROVED)
                .stream()
                .map(CommunityMember::getUser)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CommunityMember> getCommunityMemberships(Long id, String statusFilter) {
        getCommunityById(id);
        if (statusFilter == null || statusFilter.isBlank()
                || "APPROVED".equalsIgnoreCase(statusFilter.trim())) {
            return communityMemberRepository
                    .findByCommunity_CommunityIdAndStatusOrderByJoinedAtAsc(id, MembershipStatus.APPROVED);
        }

        communitySecurity.requireModeratorOrAdmin(id);

        if ("ALL".equalsIgnoreCase(statusFilter.trim())) {
            return communityMemberRepository.findByCommunity_CommunityIdOrderByJoinedAtAsc(id);
        }

        MembershipStatus status = parseStatus(statusFilter);
        return communityMemberRepository
                .findByCommunity_CommunityIdAndStatusOrderByJoinedAtAsc(id, status);
    }

    @Transactional(readOnly = true)
    public List<CommunityMember> getCommunityModerators(Long id) {
        getCommunityById(id);
        return communityMemberRepository.findByCommunity_CommunityIdAndRoleAndStatusOrderByJoinedAtAsc(
                id, CommunityRole.MODERATOR, MembershipStatus.APPROVED);
    }

    @Transactional
    public CommunityMember approveMember(Long communityId, Long userId) {
        getCommunityById(communityId);
        communitySecurity.requireModeratorOrAdmin(communityId);

        CommunityMember member = communityMemberRepository
                .findByCommunity_CommunityIdAndUser_UserId(communityId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership request not found"));

        if (member.getStatus() == MembershipStatus.APPROVED) {
            return member;
        }
        if (member.getStatus() != MembershipStatus.PENDING
                && member.getStatus() != MembershipStatus.REJECTED) {
            throw new IllegalStateException("Only pending or rejected requests can be approved");
        }

        member.setStatus(MembershipStatus.APPROVED);
        member.setReviewedBy(currentUser());
        member.setReviewedAt(LocalDateTime.now());
        CommunityMember saved = communityMemberRepository.save(member);
        notifyMember(saved, "Your request to join \"" + saved.getCommunity().getCommunityName() + "\" was approved",
                "COMMUNITY_APPROVAL", "Community Membership Approved");
        return saved;
    }

    @Transactional
    public CommunityMember rejectMember(Long communityId, Long userId) {
        getCommunityById(communityId);
        communitySecurity.requireModeratorOrAdmin(communityId);

        CommunityMember member = communityMemberRepository
                .findByCommunity_CommunityIdAndUser_UserId(communityId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Membership request not found"));

        if (member.getStatus() != MembershipStatus.PENDING) {
            throw new IllegalStateException("Only pending membership requests can be rejected");
        }

        member.setStatus(MembershipStatus.REJECTED);
        member.setRole(CommunityRole.MEMBER);
        member.setReviewedBy(currentUser());
        member.setReviewedAt(LocalDateTime.now());
        CommunityMember saved = communityMemberRepository.save(member);
        notifyMember(saved, "Your request to join \"" + saved.getCommunity().getCommunityName() + "\" was rejected",
                "COMMUNITY_REJECTION", "Community Membership Update");
        return saved;
    }

    @Transactional
    public CommunityMember removeMember(Long communityId, Long userId) {
        Community community = getCommunityById(communityId);
        communitySecurity.requireModeratorOrAdmin(communityId);

        if (community.getCreatedBy() != null
                && community.getCreatedBy().getUserId().equals(userId)) {
            throw new IllegalArgumentException("Community creator cannot be removed");
        }

        CommunityMember member = communityMemberRepository
                .findByCommunity_CommunityIdAndUser_UserId(communityId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Community member not found"));

        member.setStatus(MembershipStatus.REMOVED);
        member.setRole(CommunityRole.MEMBER);
        member.setReviewedBy(currentUser());
        member.setReviewedAt(LocalDateTime.now());
        CommunityMember saved = communityMemberRepository.save(member);
        notifyMember(saved, "You were removed from community \"" + community.getCommunityName() + "\"",
                "COMMUNITY_REMOVAL", "Community Membership Update");
        return saved;
    }

    @Transactional
    public CommunityMember updateMemberRole(Long communityId, Long userId, String roleValue) {
        Community community = getCommunityById(communityId);
        communitySecurity.requireCreatorOrAdmin(communityId);

        CommunityRole targetRole = parseRole(roleValue);

        if (community.getCreatedBy() != null
                && community.getCreatedBy().getUserId().equals(userId)
                && targetRole != CommunityRole.MODERATOR) {
            throw new IllegalArgumentException("Community creator must remain a moderator");
        }

        CommunityMember member = communityMemberRepository
                .findByCommunity_CommunityIdAndUser_UserId(communityId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Community member not found"));

        if (member.getStatus() != MembershipStatus.APPROVED) {
            throw new IllegalStateException("Only approved members can be assigned a community role");
        }

        member.setRole(targetRole);
        member.setReviewedBy(currentUser());
        member.setReviewedAt(LocalDateTime.now());
        CommunityMember saved = communityMemberRepository.save(member);
        notifyMember(saved, "Your role in community \"" + community.getCommunityName() + "\" is now " + targetRole.name(),
                "COMMUNITY_ROLE_UPDATE", "Community Role Updated");
        return saved;
    }

    private void notifyMember(CommunityMember member, String message, String eventType, String subject) {
        if (notificationService == null || member == null || member.getUser() == null || member.getCommunity() == null) {
            return;
        }
        notificationService.notifyUserSafe(
                member.getUser().getUserId(),
                message,
                eventType,
                "COMMUNITY",
                member.getCommunity().getCommunityId(),
                subject);
    }

    private MembershipStatus parseStatus(String raw) {
        try {
            return MembershipStatus.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid membership status: " + raw);
        }
    }

    private CommunityRole parseRole(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Role is required");
        }
        try {
            return CommunityRole.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid community role: " + raw);
        }
    }

    private User currentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }
}
