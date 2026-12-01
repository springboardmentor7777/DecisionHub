package com.decisionhub.repository;

import com.decisionhub.entity.PollVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface PollVoteRepository extends JpaRepository<PollVote, Long> {
    boolean existsByPollIdAndVoterId(Long pollId, Long voterId);
    List<PollVote> findAllByPollId(Long pollId);

    @Query("select count(v) from PollVote v where v.poll.createdBy.email = :email")
    long countByPollCreatorEmail(@Param("email") String email);
}
