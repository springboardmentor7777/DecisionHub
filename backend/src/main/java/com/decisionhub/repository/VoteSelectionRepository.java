package com.decisionhub.repository;

import com.decisionhub.entity.VoteSelection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface VoteSelectionRepository
        extends JpaRepository<VoteSelection, Long> {

    @Query("""
            SELECT vs.option.id, vs.option.label, COUNT(vs.id)
            FROM VoteSelection vs
            WHERE vs.vote.poll.id = :pollId
            GROUP BY vs.option.id, vs.option.label
            ORDER BY COUNT(vs.id) DESC
            """)
    List<Object[]> getOptionVoteDistribution(
            @Param("pollId") Long pollId);
}