package com.decisionhub.repository;

import com.decisionhub.entity.Ballot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface BallotRepository
        extends JpaRepository<Ballot, UUID> {

    boolean existsByDecision_IdAndUserId(
            UUID decisionId,
            UUID userId
    );

    Optional<Ballot> findByDecision_IdAndUserId(
            UUID decisionId,
            UUID userId
    );

    long countByDecision_Id(UUID decisionId);
}