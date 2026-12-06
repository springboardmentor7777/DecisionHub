package com.decisionhub.repository;

import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface DiscussionRepository extends JpaRepository<Discussion, Long> {
    List<Discussion> findAllByOrderByCreatedAtDesc();
    List<Discussion> findByCategoryOrderByCreatedAtDesc(String category);
    List<Discussion> findByCommunity_CommunityIdOrderByCreatedAtDesc(Long communityId);
    List<Discussion> findByCommunity_CommunityIdInOrderByCreatedAtDesc(Collection<Long> communityIds);
    List<Discussion> findByDiscussionTypeOrderByCreatedAtDesc(DiscussionType discussionType);
    Page<Discussion> findByIsHiddenFalseOrderByCreatedAtDesc(Pageable pageable);

    long countByIsHiddenFalse();

    long countByIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            LocalDateTime start, LocalDateTime end);

    long countByCommunity_CommunityIdAndIsHiddenFalseAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            Long communityId, LocalDateTime start, LocalDateTime end);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false GROUP BY d.discussionType")
    List<Object[]> countAllVisibleByType();

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY d.discussionType")
    List<Object[]> countAllVisibleByTypeBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.community.communityId = :communityId AND d.isHidden = false " +
           "GROUP BY d.discussionType")
    List<Object[]> countCommunityVisibleByType(@Param("communityId") Long communityId);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.community.communityId = :communityId AND d.isHidden = false " +
           "AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY d.discussionType")
    List<Object[]> countCommunityVisibleByTypeBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false AND (d.community IS NULL OR d.community.communityId IN :communityIds) " +
           "GROUP BY d.discussionType")
    List<Object[]> countAccessibleVisibleByType(@Param("communityIds") Collection<Long> communityIds);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false AND (d.community IS NULL OR d.community.communityId IN :communityIds) " +
           "AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY d.discussionType")
    List<Object[]> countAccessibleVisibleByTypeBetween(
            @Param("communityIds") Collection<Long> communityIds,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false AND d.community IS NULL GROUP BY d.discussionType")
    List<Object[]> countStandaloneVisibleByType();

    @Query("SELECT d.discussionType, COUNT(d) FROM Discussion d " +
           "WHERE d.isHidden = false AND d.community IS NULL " +
           "AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY d.discussionType")
    List<Object[]> countStandaloneVisibleByTypeBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false")
    Object[] summarizeAllVisible();

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false AND d.createdAt >= :start AND d.createdAt < :end")
    Object[] summarizeAllVisibleBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.community.communityId = :communityId AND d.isHidden = false")
    Object[] summarizeCommunityVisible(@Param("communityId") Long communityId);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.community.communityId = :communityId AND d.isHidden = false " +
           "AND d.createdAt >= :start AND d.createdAt < :end")
    Object[] summarizeCommunityVisibleBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false AND (d.community IS NULL OR d.community.communityId IN :communityIds)")
    Object[] summarizeAccessibleVisible(@Param("communityIds") Collection<Long> communityIds);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false AND (d.community IS NULL OR d.community.communityId IN :communityIds) " +
           "AND d.createdAt >= :start AND d.createdAt < :end")
    Object[] summarizeAccessibleVisibleBetween(
            @Param("communityIds") Collection<Long> communityIds,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false AND d.community IS NULL")
    Object[] summarizeStandaloneVisible();

    @Query("SELECT COUNT(d), " +
           "SUM(CASE WHEN d.isHighlighted = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isExpertAdvice = true THEN 1 ELSE 0 END), " +
           "SUM(CASE WHEN d.isLocked = true THEN 1 ELSE 0 END) " +
           "FROM Discussion d WHERE d.isHidden = false AND d.community IS NULL " +
           "AND d.createdAt >= :start AND d.createdAt < :end")
    Object[] summarizeStandaloneVisibleBetween(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(d.createdAt AS LocalDate), COUNT(d) " +
           "FROM Discussion d " +
           "WHERE d.isHidden = false AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY CAST(d.createdAt AS LocalDate) " +
           "ORDER BY CAST(d.createdAt AS LocalDate)")
    List<Object[]> countDailyDiscussions(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(d.createdAt AS LocalDate), COUNT(d) " +
           "FROM Discussion d " +
           "WHERE d.community.communityId = :communityId AND d.isHidden = false " +
           "AND d.createdAt >= :start AND d.createdAt < :end " +
           "GROUP BY CAST(d.createdAt AS LocalDate) " +
           "ORDER BY CAST(d.createdAt AS LocalDate)")
    List<Object[]> countDailyDiscussionsByCommunity(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT d.community.communityId, COUNT(d) " +
           "FROM Discussion d " +
           "WHERE d.community.communityId IN :communityIds AND d.isHidden = false " +
           "GROUP BY d.community.communityId")
    List<Object[]> countDiscussionsByCommunityIds(@Param("communityIds") Collection<Long> communityIds);
}
