package com.decisionhub.repository;

import com.decisionhub.entity.Decision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface DecisionRepository extends JpaRepository<Decision, UUID> {

    List<Decision> findByCreatedBy(UUID createdBy);

    @org.springframework.data.jpa.repository.Query(value = """
            SELECT EXISTS (SELECT 1 FROM community_members
                WHERE community_id = ?1 AND user_id = ?2)
            """, nativeQuery = true)
    boolean isMember(UUID communityId, UUID userId);

    // Same rule as BoardAccess.canRead, applied to the whole list in one query.
    @org.springframework.data.jpa.repository.Query(value = """
            SELECT d.* FROM decisions d
            WHERE d.visibility = 'PUBLIC' OR d.created_by = ?1
               OR EXISTS (SELECT 1 FROM community_members m
                          WHERE m.community_id = d.community_id AND m.user_id = ?1)
            """, nativeQuery = true)
    List<Decision> findReadable(UUID userId);

    List<Decision> findByStatus(String status);
}