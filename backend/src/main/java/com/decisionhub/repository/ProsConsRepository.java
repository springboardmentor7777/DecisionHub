package com.decisionhub.repository;

import com.decisionhub.entity.ProsCons;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ProsConsRepository
        extends JpaRepository<ProsCons, UUID> {

    List<ProsCons> findByOption_Id(UUID optionId);

    List<ProsCons> findByOption_Decision_Id(UUID decisionId);

    List<ProsCons> findByOption_Decision_IdAndCreatedBy(
            UUID decisionId, UUID createdBy);

    List<ProsCons> findByOption_IdAndCreatedBy(
            UUID optionId, UUID createdBy);
}