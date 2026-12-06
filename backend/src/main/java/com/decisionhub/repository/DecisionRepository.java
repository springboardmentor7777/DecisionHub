package com.decisionhub.repository;

import com.decisionhub.entity.Decision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface DecisionRepository extends JpaRepository<Decision, Long> {
    List<Decision> findByCreatedBy_UserId(Long userId);

    long countByIsHiddenFalse();

    long countByIsHiddenFalseAndStatus(String status);

    long countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            LocalDateTime start, LocalDateTime end);

    long countByCommunity_CommunityIdAndIsHiddenFalse(Long communityId);

    long countByCommunity_CommunityIdAndIsHiddenFalseAndStatus(Long communityId, String status);

    long countByCommunity_CommunityIdAndIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            Long communityId, LocalDateTime start, LocalDateTime end);

    @Query("SELECT CAST(d.createdAt AS LocalDate), COUNT(d) " +
           "FROM Decision d " +
           "WHERE d.isHidden = false AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY CAST(d.createdAt AS LocalDate) " +
           "ORDER BY CAST(d.createdAt AS LocalDate)")
    List<Object[]> countDailyDecisions(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(d.createdAt AS LocalDate), COUNT(d) " +
           "FROM Decision d " +
           "WHERE d.community.communityId = :communityId AND d.isHidden = false " +
           "AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY CAST(d.createdAt AS LocalDate) " +
           "ORDER BY CAST(d.createdAt AS LocalDate)")
    List<Object[]> countDailyDecisionsByCommunity(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT d.community.communityId, COUNT(d) " +
           "FROM Decision d " +
           "WHERE d.community.communityId IN :communityIds AND d.isHidden = false " +
           "GROUP BY d.community.communityId")
    List<Object[]> countDecisionsByCommunityIds(@Param("communityIds") Collection<Long> communityIds);
}
