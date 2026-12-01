package com.decisionhub.controller;

import com.decisionhub.dto.VoteRequest;
import com.decisionhub.dto.VoteResponse;
import com.decisionhub.dto.VoteResultsResponse;
import com.decisionhub.entity.Vote;
import com.decisionhub.service.VoteService;
import com.decisionhub.service.VoteResultsService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/decisions/{decisionId}/votes")
public class VoteController {

    private final VoteService voteService;
    private final VoteResultsService voteResultsService;

    public VoteController(VoteService voteService, VoteResultsService voteResultsService) {
        this.voteService = voteService;
        this.voteResultsService = voteResultsService;
    }

    // POST /api/decisions/{decisionId}/votes
    @PostMapping
    public ResponseEntity<VoteResponse> castVote(
            @PathVariable Long decisionId,
            @Valid @RequestBody VoteRequest request) {

        Vote vote = voteService.castVote(
                decisionId,
                request.getOptionId(),
                request.getRating());

        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(vote));
    }

    // GET /api/decisions/{decisionId}/votes/results
    // Returns full vote results including counts, percentages, and rating stats.
    // For PRIVATE decisions: restricted to the creator.
    // For ANONYMOUS decisions: voter identities are never returned (only aggregate counts).
    @GetMapping("/results")
    public ResponseEntity<VoteResultsResponse> getResults(@PathVariable Long decisionId) {
        return ResponseEntity.ok(voteResultsService.getResults(decisionId));
    }

    private VoteResponse toResponse(Vote v) {
        return new VoteResponse(
                v.getVoteId(),
                v.getDecision().getDecisionId(),
                v.getOption() != null ? v.getOption().getOptionId() : null,
                v.getRating(),
                v.getVotedAt());
    }
}
