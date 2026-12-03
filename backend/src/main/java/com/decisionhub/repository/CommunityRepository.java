package com.decisionhub.repository;

import com.decisionhub.entity.Community;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface CommunityRepository
        extends JpaRepository<Community, UUID> {

    boolean existsByNameIgnoreCase(String name);
}