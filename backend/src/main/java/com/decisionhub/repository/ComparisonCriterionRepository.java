package com.decisionhub.repository;

import com.decisionhub.entity.ComparisonCriterion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ComparisonCriterionRepository extends JpaRepository<ComparisonCriterion, Long> {

    @Query("SELECT cc FROM ComparisonCriterion cc WHERE cc.session.sessionId = :sessionId ORDER BY cc.sortOrder ASC, cc.criterionName ASC")
    List<ComparisonCriterion> findBySession_SessionIdOrderBySortOrderAscCriterionNameAsc(@Param("sessionId") Long sessionId);

    void deleteBySession_SessionId(Long sessionId);
}
