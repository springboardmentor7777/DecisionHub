package com.decisionhub.repository;

import com.decisionhub.entity.DiscussionComment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface DiscussionCommentRepository extends JpaRepository<DiscussionComment, Long> {

    List<DiscussionComment> findByDiscussion_IdOrderByCreatedAtAsc(Long discussionId);

    List<DiscussionComment> findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(Long discussionId);

    Page<DiscussionComment> findByDiscussion_IdAndParentCommentIsNullAndIsHiddenFalseOrderByCreatedAtAsc(
            Long discussionId, Pageable pageable);

    long countByDiscussion_IdAndIsHiddenFalse(Long discussionId);

    @Query("SELECT COUNT(dc) FROM DiscussionComment dc " +
           "WHERE dc.isHidden = false AND dc.discussion.isHidden = false")
    long countAllVisible();

    @Query("SELECT COUNT(dc) FROM DiscussionComment dc " +
           "WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    long countAllVisibleBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(dc) FROM DiscussionComment dc " +
           "WHERE dc.discussion.community.communityId = :communityId " +
           "AND dc.isHidden = false AND dc.discussion.isHidden = false")
    long countVisibleByCommunityId(@Param("communityId") Long communityId);

    @Query("SELECT COUNT(dc) FROM DiscussionComment dc " +
           "WHERE dc.discussion.community.communityId = :communityId " +
           "AND dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    long countVisibleByCommunityIdBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false")
    Object[] summarizeAllVisible();

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    Object[] summarizeAllVisibleBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.discussion.community.communityId = :communityId " +
           "AND dc.isHidden = false AND dc.discussion.isHidden = false")
    Object[] summarizeCommunityVisible(@Param("communityId") Long communityId);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.discussion.community.communityId = :communityId " +
           "AND dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    Object[] summarizeCommunityVisibleBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND (dc.discussion.community IS NULL OR dc.discussion.community.communityId IN :communityIds)")
    Object[] summarizeAccessibleVisible(@Param("communityIds") Collection<Long> communityIds);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND (dc.discussion.community IS NULL OR dc.discussion.community.communityId IN :communityIds) " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    Object[] summarizeAccessibleVisibleBetween(
            @Param("communityIds") Collection<Long> communityIds,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.discussion.community IS NULL")
    Object[] summarizeStandaloneVisible();

    @Query("SELECT COUNT(dc), " +
           "SUM(CASE WHEN dc.isSuggestion = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN dc.isHighlighted = true THEN 1 ELSE 0 END) " +
           "FROM DiscussionComment dc WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.discussion.community IS NULL " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end")
    Object[] summarizeStandaloneVisibleBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(dc.createdAt AS LocalDate), COUNT(dc) " +
           "FROM DiscussionComment dc " +
           "WHERE dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end " +
           "GROUP BY CAST(dc.createdAt AS LocalDate) " +
           "ORDER BY CAST(dc.createdAt AS LocalDate)")
    List<Object[]> countDailyDiscussionComments(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(dc.createdAt AS LocalDate), COUNT(dc) " +
           "FROM DiscussionComment dc " +
           "WHERE dc.discussion.community.communityId = :communityId " +
           "AND dc.isHidden = false AND dc.discussion.isHidden = false " +
           "AND dc.createdAt >= :start AND dc.createdAt < :end " +
           "GROUP BY CAST(dc.createdAt AS LocalDate) " +
           "ORDER BY CAST(dc.createdAt AS LocalDate)")
    List<Object[]> countDailyDiscussionCommentsByCommunity(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);
}
