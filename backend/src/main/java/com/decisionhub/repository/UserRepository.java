package com.decisionhub.repository;

import com.decisionhub.dto.MentionResponse;
import com.decisionhub.entity.User;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    long countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(LocalDateTime start, LocalDateTime end);

    @Query("SELECT u.role.roleName, COUNT(u) FROM User u GROUP BY u.role.roleName")
    List<Object[]> countUsersGroupedByRole();

    @Query("SELECT CAST(u.createdAt AS LocalDate), COUNT(u) " +
           "FROM User u " +
           "WHERE u.createdAt >= :start AND u.createdAt < :end " +
           "GROUP BY CAST(u.createdAt AS LocalDate) " +
           "ORDER BY CAST(u.createdAt AS LocalDate)")
    List<Object[]> countDailyRegistrations(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(DISTINCT u.userId) FROM User u WHERE " +
           "EXISTS (SELECT 1 FROM Decision d WHERE d.createdBy = u AND d.isHidden = false AND d.createdAt >= :start AND d.createdAt < :end) OR " +
           "EXISTS (SELECT 1 FROM Vote v WHERE v.user = u AND v.votedAt >= :start AND v.votedAt < :end) OR " +
           "EXISTS (SELECT 1 FROM Comment c WHERE c.user = u AND c.isHidden = false AND c.createdAt >= :start AND c.createdAt < :end) OR " +
           "EXISTS (SELECT 1 FROM Discussion disc WHERE disc.user = u AND disc.isHidden = false AND disc.createdAt >= :start AND disc.createdAt < :end) OR " +
           "EXISTS (SELECT 1 FROM DiscussionComment dc WHERE dc.user = u AND dc.isHidden = false AND dc.createdAt >= :start AND dc.createdAt < :end)")
    long countActiveUsersBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT new com.decisionhub.dto.MentionResponse(" +
           "u.userId, u.fullName, COALESCE(r.roleName, 'USER')) " +
           "FROM User u LEFT JOIN u.role r " +
           "WHERE LOCATE(LOWER(:query), LOWER(u.fullName)) > 0 " +
           "ORDER BY LOWER(u.fullName) ASC, u.userId ASC")
    List<MentionResponse> searchUsersForMention(
            @Param("query") String query,
            Pageable pageable);

    @Query("SELECT new com.decisionhub.dto.MentionResponse(" +
           "u.userId, u.fullName, COALESCE(r.roleName, 'USER')) " +
           "FROM User u LEFT JOIN u.role r " +
           "WHERE LOCATE(LOWER(:query), LOWER(u.fullName)) > 0 " +
           "AND (UPPER(COALESCE(r.roleName, '')) = 'ADMIN' " +
           "     OR u.userId = :creatorId " +
           "     OR EXISTS (SELECT 1 FROM CommunityMember cm " +
           "                WHERE cm.community.communityId = :communityId " +
           "                  AND cm.user.userId = u.userId " +
           "                  AND cm.status = com.decisionhub.entity.MembershipStatus.APPROVED)) " +
           "ORDER BY LOWER(u.fullName) ASC, u.userId ASC")
    List<MentionResponse> searchCommunityUsersForMention(
            @Param("communityId") Long communityId,
            @Param("creatorId") Long creatorId,
            @Param("query") String query,
            Pageable pageable);
}
