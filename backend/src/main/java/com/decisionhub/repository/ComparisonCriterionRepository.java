package com.decisionhub.repository;

import com.decisionhub.entity.ComparisonCriterion;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComparisonCriterionRepository extends JpaRepository<ComparisonCriterion, Long> {
    List<ComparisonCriterion> findAllByBoard_IdOrderByIdAsc(Long boardId);
    Optional<ComparisonCriterion> findByIdAndBoard_Id(Long id, Long boardId);
    void deleteAllByBoard_Id(Long boardId);
}
