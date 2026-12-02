package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class VoteService {
    private final VoteRepository voteRepository;
    private final DecisionRepository decisionRepository;
    private final OptionRepository optionRepository;

    @Transactional
    public Vote castVote(UUID decisionId, UUID optionId, UUID userId) {
        // 1. Check if user already voted (Your test expects this!)
        if (voteRepository.existsByDecisionIdAndUserId(decisionId, userId)) {
            throw new IllegalStateException("User has already voted on this decision");
        }

        // 2. Fetch the decision and option
        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new RuntimeException("Decision not found"));
        Option option = optionRepository.findById(optionId)
                .orElseThrow(() -> new RuntimeException("Option not found"));

        // 3. Create and save the vote
        Vote vote = Vote.builder()
                .decision(decision)
                .option(option)
                .userId(userId)
                .votedAt(LocalDateTime.now())
                .build();

        return voteRepository.save(vote);
    }
}