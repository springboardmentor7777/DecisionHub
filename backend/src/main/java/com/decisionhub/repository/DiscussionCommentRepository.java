package com.decisionhub.repository;

import com.decisionhub.entity.DiscussionComment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DiscussionCommentRepository extends JpaRepository<DiscussionComment, Long> {
   List<DiscussionComment> findAllByDecisionIdAndParentIsNullOrderByCreatedAtAsc(
        Long decisionId);
    Optional<DiscussionComment> findByIdAndDecisionId(Long id, Long decisionId);
    long countByDecision_CreatedBy_Email(String email);
    long countByDecisionId(Long decisionId);
}
