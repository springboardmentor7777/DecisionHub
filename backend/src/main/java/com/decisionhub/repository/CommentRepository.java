package com.decisionhub.repository;

import com.decisionhub.entity.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    List<Comment> findByDecision_DecisionIdOrderByCreatedAtAsc(Long decisionId);

    long countByIsHiddenFalse();

    long countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            LocalDateTime start, LocalDateTime end);

    @Query("SELECT COUNT(c) FROM Comment c " +
           "WHERE c.decision.community.communityId = :communityId " +
           "AND c.isHidden = false AND c.decision.isHidden = false")
    long countVisibleByCommunityId(@Param("communityId") Long communityId);

    @Query("SELECT COUNT(c) FROM Comment c " +
           "WHERE c.decision.community.communityId = :communityId " +
           "AND c.isHidden = false AND c.decision.isHidden = false " +
           "AND c.createdAt >= :start AND c.createdAt < :end")
    long countVisibleByCommunityIdBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(c.createdAt AS LocalDate), COUNT(c) " +
           "FROM Comment c " +
           "WHERE c.isHidden = false AND c.createdAt >= :start AND c.createdAt < :end " +
           "GROUP BY CAST(c.createdAt AS LocalDate) " +
           "ORDER BY CAST(c.createdAt AS LocalDate)")
    List<Object[]> countDailyComments(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(c.createdAt AS LocalDate), COUNT(c) " +
           "FROM Comment c " +
           "WHERE c.decision.community.communityId = :communityId " +
           "AND c.isHidden = false AND c.decision.isHidden = false " +
           "AND c.createdAt >= :start AND c.createdAt < :end " +
           "GROUP BY CAST(c.createdAt AS LocalDate) " +
           "ORDER BY CAST(c.createdAt AS LocalDate)")
    List<Object[]> countDailyCommentsByCommunity(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);
}
