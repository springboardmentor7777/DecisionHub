package com.decisionhub.service;

import com.decisionhub.dto.ApiDtos.*;
import com.decisionhub.entity.*;
import com.decisionhub.repository.CommunityMembershipRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.DecisionBoardRepository;
import com.decisionhub.repository.UserNotificationRepository;
import com.decisionhub.repository.UserRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Community rules:
 * - Anyone can browse communities; signed-in users can create, join and leave them.
 * - The owner (or an administrator) can edit and delete a community.
 * - The owner, a moderator or an administrator can remove members. The owner can never be removed.
 */
@Service
public class CommunityService {
    private final CommunityRepository communities;
    private final CommunityMembershipRepository memberships;
    private final UserRepository users;
    private final DecisionBoardRepository boards;
    private final UserNotificationRepository notifications;

    public CommunityService(CommunityRepository communities, CommunityMembershipRepository memberships,
                            UserRepository users, DecisionBoardRepository boards,
                            UserNotificationRepository notifications) {
        this.communities = communities;
        this.memberships = memberships;
        this.users = users;
        this.boards = boards;
        this.notifications = notifications;
    }

    /** Lists communities, newest first. Filters are optional. email may be null (guest). */
    @Transactional(readOnly = true)
    public List<CommunityResponse> list(String email, CommunityCategory category, String query) {
        Set<Long> joined = joinedCommunityIds(email);
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : memberships.countMembersPerCommunity()) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return communities.findAllByOrderByCreatedAtDesc().stream()
                .filter(community -> category == null || community.getCategory() == category)
                .filter(community -> needle.isEmpty()
                        || community.getName().toLowerCase(Locale.ROOT).contains(needle)
                        || (community.getDescription() != null
                        && community.getDescription().toLowerCase(Locale.ROOT).contains(needle)))
                .map(community -> response(community, joined.contains(community.getId()),
                        counts.getOrDefault(community.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    public CommunityResponse get(Long id, String email) {
        return response(findCommunity(id), joinedCommunityIds(email).contains(id));
    }

    @Transactional
    public CommunityResponse create(String email, CreateCommunityRequest request) {
        AppUser owner = user(email);
        if (communities.existsByNameIgnoreCase(request.name().trim())) {
            throw new IllegalArgumentException("A community with this name already exists");
        }
        Community community = communities.save(new Community(request.name().trim(), request.description(),
                request.category(), owner));
        memberships.save(new CommunityMembership(community, owner));
        return response(community, true);
    }

    @Transactional
    public CommunityResponse update(Long id, String email, UpdateCommunityRequest request) {
        Community community = findCommunity(id);
        AppUser caller = user(email);
        if (!canManage(community, caller)) {
            throw new ForbiddenException("Only the community owner or an administrator can edit this community");
        }
        String name = request.name().trim();
        Optional<Community> sameName = communities.findByNameIgnoreCase(name);
        if (sameName.isPresent() && !sameName.get().getId().equals(id)) {
            throw new IllegalArgumentException("A community with this name already exists");
        }
        community.update(name, request.description(), request.category());
        return response(community, memberships.existsByCommunity_IdAndUser_Id(id, caller.getId()));
    }

    @Transactional
    public CommunityResponse join(Long id, String email) {
        Community community = findCommunity(id);
        AppUser user = user(email);
        if (!memberships.existsByCommunity_IdAndUser_Id(id, user.getId())) {
            memberships.save(new CommunityMembership(community, user));
        }
        return response(community, true);
    }

    @Transactional
    public void leave(Long id, String email) {
        Community community = findCommunity(id);
        AppUser user = user(email);
        if (community.getOwner().getId().equals(user.getId())) {
            throw new IllegalArgumentException("Community owners cannot leave; delete the community instead");
        }
        memberships.findByCommunity_IdAndUser_Id(id, user.getId())
                .ifPresent(memberships::delete);
    }

    @Transactional(readOnly = true)
    public List<CommunityMemberResponse> members(Long id) {
        Community community = findCommunity(id);
        return memberships.findAllByCommunity_Id(community.getId()).stream()
                .map(member -> new CommunityMemberResponse(member.getUser().getId(),
                        member.getUser().getDisplayName(), member.getUser().getRole(), member.getJoinedAt()))
                .toList();
    }

    /** Removes a member. Allowed for the community owner, a moderator or an administrator. */
    @Transactional
    public void removeMember(Long communityId, Long userId, String email) {
        Community community = findCommunity(communityId);
        AppUser caller = user(email);
        if (!canManage(community, caller) && caller.getRole() != Role.MODERATOR) {
            throw new ForbiddenException(
                    "Only the community owner, a moderator or an administrator can remove members");
        }
        if (community.getOwner().getId().equals(userId)) {
            throw new ConflictException("The community owner cannot be removed");
        }
        CommunityMembership membership = memberships.findByCommunity_IdAndUser_Id(communityId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        AppUser removed = membership.getUser();
        memberships.delete(membership);
        notifications.save(new UserNotification(removed,
                "You were removed from the community \"" + community.getName() + "\"", null));
    }

    @Transactional
    public void delete(Long id, String email) {
        Community community = findCommunity(id);
        AppUser caller = user(email);
        if (!canManage(community, caller)) {
            throw new ForbiddenException("Only the community owner or an administrator can delete this community");
        }
        boards.unlinkCommunity(id); // boards stay with their owners, no longer shared
        memberships.deleteAllByCommunity_Id(id);
        communities.delete(community);
    }

    private boolean canManage(Community community, AppUser caller) {
        return community.getOwner().getId().equals(caller.getId()) || caller.getRole() == Role.ADMIN;
    }

    private Set<Long> joinedCommunityIds(String email) {
        if (email == null) {
            return Set.of();
        }
        Optional<AppUser> user = users.findByEmailIgnoreCase(email);
        if (user.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(memberships.findCommunityIdsByUserId(user.get().getId()));
    }

    private Community findCommunity(Long id) {
        return communities.findById(id).orElseThrow(() -> new ResourceNotFoundException("Community not found"));
    }

    private AppUser user(String email) {
        return users.findByEmailIgnoreCase(email).orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private CommunityResponse response(Community community, boolean member) {
        return response(community, member, memberships.countByCommunity_Id(community.getId()));
    }

    private CommunityResponse response(Community community, boolean member, long memberCount) {
        return new CommunityResponse(community.getId(), community.getName(), community.getDescription(),
                community.getCategory(), community.getOwner().getId(), community.getOwner().getDisplayName(),
                memberCount, community.getCreatedAt(), member);
    }
}
