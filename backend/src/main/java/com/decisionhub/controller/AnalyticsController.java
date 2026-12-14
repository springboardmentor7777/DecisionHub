package com.decisionhub.controller;

import com.decisionhub.entity.Vote;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.repository.VoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final UserRepository userRepository;
    private final DecisionRepository decisionRepository;
    private final VoteRepository voteRepository;

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Long>> getSummary() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("totalDecisions", decisionRepository.count());
        stats.put("totalVotes", voteRepository.count());
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/decisions/{id}/votes")
    public ResponseEntity<Map<String, Long>> getVoteDistribution(@PathVariable UUID id) {
        List<Vote> votes = voteRepository.findAllByDecision_Id(id);

        Map<String, Long> distribution = votes.stream()
                .collect(Collectors.groupingBy(
                        v -> v.getOption().getOptionText(),
                        Collectors.counting()
                ));

        return ResponseEntity.ok(distribution);
    }
}