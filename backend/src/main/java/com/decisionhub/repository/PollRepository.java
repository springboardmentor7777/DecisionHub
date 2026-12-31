package com.decisionhub.repository;

import com.decisionhub.entity.Poll;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PollRepository extends JpaRepository<Poll, Long> {
    List<Poll> findAllByBoardIdOrderByCreatedAtDesc(Long boardId);
    List<Poll> findAllByOrderByCreatedAtDesc();
    long countByCreatedBy_Email(String email);
    long countByCreatedBy_EmailAndActiveTrue(String email);
    List<Poll> findAllByCreatedBy_EmailOrderByCreatedAtDesc(String email);
}
