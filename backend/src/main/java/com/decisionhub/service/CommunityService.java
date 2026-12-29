package com.decisionhub.service;

import com.decisionhub.dto.CommunityRequest;
import com.decisionhub.dto.CommunityResponse;
import com.decisionhub.entity.Community;
import com.decisionhub.repository.CommunityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CommunityService {

    private final CommunityRepository communityRepository;
    private final JdbcTemplate jdbcTemplate;

    @Transactional
    public void invite(UUID communityId, UUID actor, String email) {
        Community group = findCommunity(communityId);
        if (!actor.equals(group.getCreatedBy())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the owner can invite members");
        }
        // Return the same response whether or not this address has an account.
        jdbcTemplate.update("""
            INSERT INTO notifications(user_id,type,message,related_entity_id,delivery_status,sent_at)
            SELECT u.id, 'INVITATION', ?, ?, 'SENT', now() FROM users u
            WHERE u.email=? AND u.id<>?
            AND NOT EXISTS (SELECT FROM community_members m WHERE m.community_id=? AND m.user_id=u.id)
            AND NOT EXISTS (SELECT FROM notifications n WHERE n.type='INVITATION' AND n.user_id=u.id
                           AND n.related_entity_id=? AND n.created_at>now()-interval '24 hours')
            """, "Invitation to join " + group.getName(), communityId, email, actor, communityId, communityId);
    }

    @Transactional(readOnly = true)
    public List<CommunityResponse> getCommunities(UUID userId) {
        // One query for all member counts instead of two per community
        java.util.Map<UUID, Long> members = new java.util.HashMap<>();
        java.util.Set<UUID> joined = new java.util.HashSet<>();

        jdbcTemplate.query(
                """
                SELECT community_id, COUNT(*) AS members,
                       BOOL_OR(user_id = ?) AS joined
                FROM community_members
                GROUP BY community_id
                """,
                (org.springframework.jdbc.core.RowCallbackHandler) row -> {
                    UUID id = row.getObject("community_id", UUID.class);
                    members.put(id, row.getLong("members"));
                    if (row.getBoolean("joined")) {
                        joined.add(id);
                    }
                },
                userId);

        return communityRepository.findAll()
                .stream()
                .map(community -> toResponse(community, userId,
                        members.getOrDefault(community.getId(), 0L),
                        joined.contains(community.getId())))
                .toList();
    }

    @Transactional
    public CommunityResponse createCommunity(
            CommunityRequest request, UUID userId) {

        String name = request.name().trim();

        if (communityRepository.existsByNameIgnoreCase(name)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Community already exists"
            );
        }

        Community community = Community.builder()
                .name(name)
                .description(request.description().trim())
                .category(request.category())
                .createdBy(userId)
                .createdAt(LocalDateTime.now())
                .build();

        community = communityRepository.saveAndFlush(community);
        jdbcTemplate.update("INSERT INTO community_members(community_id, user_id, role) VALUES (?, ?, 'ADMIN')",
                community.getId(), userId);

        return toResponse(community, userId);
    }

    @Transactional
    public CommunityResponse joinCommunity(
            UUID communityId, UUID userId) {

        Community community = findCommunity(communityId);

        jdbcTemplate.update(
                """
                INSERT INTO community_members
                (community_id, user_id, role)
                VALUES (?, ?, 'MEMBER')
                ON CONFLICT (community_id, user_id)
                DO NOTHING
                """,
                communityId, userId
        );

        return toResponse(community, userId);
    }

    @Transactional
    public CommunityResponse leaveCommunity(
            UUID communityId, UUID userId) {

        Community community = findCommunity(communityId);

        jdbcTemplate.update(
                """
                DELETE FROM community_members
                WHERE community_id = ? AND user_id = ?
                """,
                communityId, userId
        );

        return toResponse(community, userId);
    }

    @Transactional
    public void deleteCommunity(
            UUID communityId, UUID userId) {

        Community community = findCommunity(communityId);

        if (!userId.equals(community.getCreatedBy())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the owner can delete this community"
            );
        }

        communityRepository.delete(community);
    }

    private Community findCommunity(UUID communityId) {

        return communityRepository.findById(communityId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Community not found"
                ));
    }

    private CommunityResponse toResponse(
            Community community, UUID userId) {

        Long members = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM community_members
                WHERE community_id = ?
                """,
                Long.class,
                community.getId()
        );

        Boolean joined = jdbcTemplate.queryForObject(
                """
                SELECT EXISTS (
                    SELECT 1 FROM community_members
                    WHERE community_id = ? AND user_id = ?
                )
                """,
                Boolean.class,
                community.getId(), userId
        );

        return toResponse(community, userId,
                members == null ? 0 : members,
                Boolean.TRUE.equals(joined));
    }

    private CommunityResponse toResponse(
            Community community, UUID userId, long members, boolean joined) {

        return new CommunityResponse(
                community.getId(),
                community.getName(),
                community.getDescription(),
                community.getCategory(),
                joined,
                members,
                community.getCreatedBy(),
                userId.equals(community.getCreatedBy())
        );
    }
}