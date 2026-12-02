package com.decisionhub.controller;

import com.decisionhub.entity.Vote;
import com.decisionhub.service.VoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/votes")
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;

    @PostMapping
    public ResponseEntity<?> castVote(@RequestBody Map<String, String> request) {
        UUID decisionId = UUID.fromString(request.get("decisionId"));
        UUID optionId = UUID.fromString(request.get("optionId"));
        UUID userId = UUID.fromString("00000000-0000-0000-0000-000000000000");

        Vote vote = voteService.castVote(decisionId, optionId, userId);
        return ResponseEntity.ok(vote);
    }
}