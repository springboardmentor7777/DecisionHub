package com.decisionhub.repository;

import com.decisionhub.entity.Report;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface ReportRepository extends JpaRepository<Report, Long> {

    List<Report> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"reportedBy", "community", "reviewedBy"})
    List<Report> findByReportedBy_UserIdOrderByCreatedAtDesc(Long userId);

    List<Report> findByCommunity_CommunityIdOrderByCreatedAtDesc(Long communityId);

    List<Report> findByCommunity_CommunityIdInOrderByCreatedAtDesc(Collection<Long> communityIds);

    long countByStatusIgnoreCase(String status);

    long countByCommunity_CommunityIdAndStatusIgnoreCase(Long communityId, String status);

    boolean existsByReportedBy_UserIdAndTargetTypeAndTargetId(
            Long userId, String targetType, Long targetId);

    @Query("SELECT DISTINCT r.targetId FROM Report r " +
           "WHERE r.reportedBy.userId = :userId AND r.targetType = :targetType")
    List<Long> findReportedTargetIds(
            @Param("userId") Long userId,
            @Param("targetType") String targetType);
}
