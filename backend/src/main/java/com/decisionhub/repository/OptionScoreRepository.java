package com.decisionhub.repository;

import com.decisionhub.entity.OptionScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OptionScoreRepository extends JpaRepository<OptionScore, UUID> {

    List<OptionScore> findByOption_Id(UUID optionId);

    List<OptionScore> findByOption_Decision_Id(UUID decisionId);

    Optional<OptionScore> findByOption_IdAndFactor_Id(
            UUID optionId,
            UUID factorId
    );
}
