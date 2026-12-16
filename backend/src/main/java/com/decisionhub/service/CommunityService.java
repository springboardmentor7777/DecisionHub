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

    @Transactional(readOnly = true)
    public List<CommunityResponse> getCommunities(UUID userId) {
        return communityRepository.findAll()
                .stream()
                .map(community -> toResponse(community, userId))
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

        // 👇 Insert this block after saveAndFlush
        jdbcTemplate.update(
                """
                INSERT INTO community_members
                (community_id, user_id, role)
                VALUES (?, ?, 'MODERATOR')
                ON CONFLICT (community_id, user_id)
                DO UPDATE SET role = 'MODERATOR'
                """,
                community.getId(), userId
        );
        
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

        return new CommunityResponse(
                community.getId(),
                community.getName(),
                community.getDescription(),
                community.getCategory(),
                Boolean.TRUE.equals(joined),
                members == null ? 0 : members,
                community.getCreatedBy(),
                userId.equals(community.getCreatedBy())
        );
    }
}