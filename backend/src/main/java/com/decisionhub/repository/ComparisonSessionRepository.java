package com.decisionhub.repository;

import com.decisionhub.entity.ComparisonSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ComparisonSessionRepository extends JpaRepository<ComparisonSession, Long> {
    List<ComparisonSession> findByCreatedBy_UserIdOrderByCreatedAtDesc(Long userId);
}
