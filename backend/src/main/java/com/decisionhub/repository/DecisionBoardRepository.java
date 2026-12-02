package com.decisionhub.repository;

import com.decisionhub.entity.BoardVisibility;
import com.decisionhub.entity.DecisionBoard;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DecisionBoardRepository extends JpaRepository<DecisionBoard, Long> {
    @EntityGraph(attributePaths = {"owner", "options", "community"})
    List<DecisionBoard> findAllByVisibilityOrderByCreatedAtDesc(BoardVisibility visibility);

    @EntityGraph(attributePaths = {"owner", "options", "community"})
    List<DecisionBoard> findAllByOwner_IdOrderByCreatedAtDesc(Long ownerId);

    @EntityGraph(attributePaths = {"owner", "options", "community"})
    Optional<DecisionBoard> findWithOptionsById(Long id);

    @EntityGraph(attributePaths = {"owner", "options", "community"})
    List<DecisionBoard> findAllByCommunity_IdOrderByCreatedAtDesc(Long communityId);

    /** Detaches every board from a community (used when the community is deleted). */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update DecisionBoard b set b.community = null where b.community.id = :communityId")
    int unlinkCommunity(@Param("communityId") Long communityId);

    long countByOwner_Id(Long ownerId);
    long countByCategoryIgnoreCase(String category);

    @Query("select b.category, count(b.id) from DecisionBoard b group by b.category order by count(b.id) desc")
    List<Object[]> countByCategory();
}
