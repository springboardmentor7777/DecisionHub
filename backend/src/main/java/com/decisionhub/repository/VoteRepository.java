package com.decisionhub.repository;

import com.decisionhub.entity.Vote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface VoteRepository extends JpaRepository<Vote, Long> {

    /**
     * B6 — Duplicate-vote guard.
     * Returns true if the given user has already cast any vote on the given decision.
     * Used by VoteService.castVote() for SINGLE_CHOICE and RATING polls.
     */
    boolean existsByUser_UserIdAndDecision_DecisionId(Long userId, Long decisionId);

    /**
     * D3 — MULTIPLE_CHOICE duplicate-option guard.
     * Returns true if the given user has already voted for this specific option
     * on this decision. Used to prevent double-selecting the same option while
     * still allowing multiple different options in a MULTIPLE_CHOICE poll.
     */
    boolean existsByUser_UserIdAndDecision_DecisionIdAndOption_OptionId(
            Long userId, Long decisionId, Long optionId);

    /**
     * Returns the number of votes cast for a specific option.
     * Used for the single-option (POST) path where only one option is involved.
     */
    long countByOption_OptionId(Long optionId);

    long countByDecision_DecisionId(Long decisionId);

    @Query("SELECT COALESCE(AVG(v.rating), 0), COUNT(v.rating) " +
           "FROM Vote v WHERE v.decision.decisionId = :decisionId AND v.rating IS NOT NULL")
    Object[] summarizeRatingsByDecisionId(@Param("decisionId") Long decisionId);

    /**
     * Bulk vote-count query: returns one Object[]{optionId, count} row per option
     * that has at least one vote, restricted to the given option-ID set.
     */
    @Query("SELECT v.option.optionId, COUNT(v) FROM Vote v " +
           "WHERE v.option.optionId IN :optionIds " +
           "GROUP BY v.option.optionId")
    List<Object[]> countVotesGroupedByOptionIds(@Param("optionIds") Collection<Long> optionIds);

    /**
     * Find all votes for a decision (used for RATING results calculation).
     */
    @Query("SELECT v FROM Vote v WHERE v.decision.decisionId = :decisionId")
    List<Vote> findByDecisionId(@Param("decisionId") Long decisionId);

    long countByVotedAtGreaterThanEqualAndVotedAtLessThan(LocalDateTime start, LocalDateTime end);

    @Query("SELECT COUNT(v) FROM Vote v " +
           "WHERE v.decision.community.communityId = :communityId AND v.decision.isHidden = false")
    long countByCommunityId(@Param("communityId") Long communityId);

    @Query("SELECT COUNT(v) FROM Vote v " +
           "WHERE v.decision.community.communityId = :communityId AND v.decision.isHidden = false " +
           "AND v.votedAt >= :start AND v.votedAt < :end")
    long countByCommunityIdBetween(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(v.votedAt AS LocalDate), COUNT(v) " +
           "FROM Vote v " +
           "WHERE v.votedAt >= :start AND v.votedAt < :end " +
           "GROUP BY CAST(v.votedAt AS LocalDate) " +
           "ORDER BY CAST(v.votedAt AS LocalDate)")
    List<Object[]> countDailyVotes(
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT CAST(v.votedAt AS LocalDate), COUNT(v) " +
           "FROM Vote v " +
           "WHERE v.decision.community.communityId = :communityId AND v.decision.isHidden = false " +
           "AND v.votedAt >= :start AND v.votedAt < :end " +
           "GROUP BY CAST(v.votedAt AS LocalDate) " +
           "ORDER BY CAST(v.votedAt AS LocalDate)")
    List<Object[]> countDailyVotesByCommunity(
            @Param("communityId") Long communityId,
            @Param("start") LocalDateTime start,
            @Param("end") LocalDateTime end);

    @Query("SELECT v.decision.community.communityId, COUNT(v) " +
           "FROM Vote v " +
           "WHERE v.decision.community.communityId IN :communityIds AND v.decision.isHidden = false " +
           "GROUP BY v.decision.community.communityId")
    List<Object[]> countVotesByCommunityIds(@Param("communityIds") Collection<Long> communityIds);
}
