package com.decisionhub.repository;

import com.decisionhub.entity.Vote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VoteRepository
        extends JpaRepository<Vote, UUID> {

    boolean existsByDecisionIdAndUserId(
            UUID decisionId,
            UUID userId
    );

    long countByDecision_Id(UUID decisionId);

    long countByDecision_IdAndOption_Id(
            UUID decisionId,
            UUID optionId
    );

    Optional<Vote> findByDecision_IdAndUserId(
            UUID decisionId,
            UUID userId
    );

    List<Vote> findAllByDecision_Id(UUID decisionId);

    List<Vote> findAllByDecision_IdAndUserId(
            UUID decisionId,
            UUID userId
    );

    @org.springframework.data.jpa.repository.Query(
            "select v from Vote v join fetch v.decision where v.userId = ?1")
    List<Vote> findAllWithDecisionByUserId(UUID userId);

    List<Vote> findAllByBallotId(UUID ballotId);

    List<Vote> findAllByDecision_IdAndOption_Id(
            UUID decisionId,
            UUID optionId
    );
}