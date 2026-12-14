
package com.decisionhub.repository;

import com.decisionhub.entity.Suggestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SuggestionRepository extends JpaRepository<Suggestion, Long> {

    List<Suggestion> findAllByDecisionIdOrderByCreatedAtDesc(Long decisionId);

    List<Suggestion> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Suggestion> findByIdAndDecisionId(Long id, Long decisionId);

    List<Suggestion> findAllByDecisionIdAndStatusOrderByCreatedAtDesc(
            Long decisionId, String status);
}
