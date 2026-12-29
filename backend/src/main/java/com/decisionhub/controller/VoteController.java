package com.decisionhub.controller;

import com.decisionhub.dto.VoteRequest;
import com.decisionhub.dto.MyBallotResponse;
import com.decisionhub.dto.VoteResponse;
import com.decisionhub.entity.User;
import com.decisionhub.service.VoteService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/votes")
@RequiredArgsConstructor
public class VoteController {

    private final VoteService voteService;

    // Submit Single, Multiple or Rating-Based vote
    @PostMapping
    public ResponseEntity<VoteResponse> castVote(
            @Valid @RequestBody VoteRequest request,
            @AuthenticationPrincipal User user) {

        VoteResponse response =
                voteService.castVote(request, user.getId());

        return ResponseEntity.ok(response);
    }

    // The current user's own votes, used by the dashboard
    @GetMapping("/mine")
    public ResponseEntity<List<MyBallotResponse>> getMyBallots(
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                voteService.getMyBallots(user.getId()));
    }

    // Retrieve voting results
    @GetMapping("/{decisionId}/results")
    public ResponseEntity<VoteResponse> getResults(
            @PathVariable UUID decisionId,
            @AuthenticationPrincipal User user) {

        VoteResponse response =
                voteService.getResults(decisionId, user.getId());

        return ResponseEntity.ok(response);
    }
}