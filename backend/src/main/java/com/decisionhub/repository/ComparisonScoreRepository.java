package com.decisionhub.repository;

import com.decisionhub.entity.ComparisonScore;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ComparisonScoreRepository extends JpaRepository<ComparisonScore, Long> {
    List<ComparisonScore> findBySession_SessionId(Long sessionId);
    Optional<ComparisonScore> findByItem_ItemIdAndCriterion_CriterionId(Long itemId, Long criterionId);
    void deleteBySession_SessionId(Long sessionId);
}
