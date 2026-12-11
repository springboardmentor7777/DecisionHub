package com.decisionhub.controller;

import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.repository.VoteRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {

    private final UserRepository userRepository;
    private final DecisionRepository decisionRepository;
    private final VoteRepository voteRepository;

    @GetMapping("/summary")
    public ResponseEntity<?> getSummary() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("totalDecisions", decisionRepository.count());
        stats.put("totalVotes", voteRepository.count());
        return ResponseEntity.ok(stats);
    }
}