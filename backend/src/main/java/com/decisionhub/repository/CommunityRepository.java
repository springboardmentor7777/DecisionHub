package com.decisionhub.repository;

import com.decisionhub.entity.Community;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CommunityRepository extends JpaRepository<Community, Long> {
    List<Community> findByCategoryIgnoreCase(String category);
    List<Community> findByCreatedBy_EmailIgnoreCase(String email);

    @Query("SELECT c.communityId FROM Community c " +
           "WHERE c.requiresApproval = false OR (c.createdBy IS NOT NULL AND LOWER(c.createdBy.email) = LOWER(:email))")
    List<Long> findPublicOrCreatedCommunityIds(@Param("email") String email);
}
