package com.decisionhub.repository;

import com.decisionhub.entity.ComparisonItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ComparisonItemRepository extends JpaRepository<ComparisonItem, Long> {

    @Query("SELECT ci FROM ComparisonItem ci WHERE ci.session.sessionId = :sessionId ORDER BY ci.sortOrder ASC, ci.createdAt ASC")
    List<ComparisonItem> findBySession_SessionIdOrderBySortOrderAscCreatedAtAsc(@Param("sessionId") Long sessionId);

    void deleteBySession_SessionId(Long sessionId);
}
