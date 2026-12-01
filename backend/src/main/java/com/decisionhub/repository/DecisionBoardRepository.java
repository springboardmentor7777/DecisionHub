package com.decisionhub.repository;

import com.decisionhub.entity.DecisionBoard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DecisionBoardRepository extends JpaRepository<DecisionBoard, Long> {
    List<DecisionBoard> findAllByOrderByCreatedAtDesc();
    long countByCreatedBy_Email(String email);
    long countByCreatedBy_EmailAndStatusIgnoreCase(String email, String status);
    List<DecisionBoard> findAllByCreatedBy_EmailOrderByCreatedAtDesc(String email);
    Optional<DecisionBoard> findByIdAndCreatedByEmail(Long id, String email);
}
