package com.decisionhub.repository;

import com.decisionhub.entity.Option;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OptionRepository extends JpaRepository<Option, UUID> {

    List<Option> findByDecision_Id(UUID decisionId);

    List<Option> findByDecision_IdIn(java.util.Collection<UUID> decisionIds);

    long countByDecision_Id(UUID decisionId);
}
