package com.decisionhub.controller;

import com.decisionhub.dto.ApiDtos.MyVotesResponse;
import com.decisionhub.dto.ApiDtos.VoteRequest;
import com.decisionhub.dto.ApiDtos.VoteResponse;
import com.decisionhub.dto.ApiDtos.VoterResponse;
import com.decisionhub.service.VoteService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/boards/{boardId}")
public class VoteController {
    private final VoteService votes;

    public VoteController(VoteService votes) {
        this.votes = votes;
    }

    @PostMapping("/votes")
    public VoteResponse vote(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user,
                             @Valid @RequestBody VoteRequest request) {
        return votes.vote(boardId, user == null ? null : user.getUsername(), request);
    }

    @GetMapping("/votes")
    public VoteResponse results(@PathVariable Long boardId,
                                @AuthenticationPrincipal UserDetails user) {
        return votes.results(boardId, user == null ? null : user.getUsername());
    }

    @GetMapping("/votes/mine")
    public MyVotesResponse myVotes(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user) {
        return votes.myVotes(boardId, user.getUsername());
    }

    @GetMapping("/voters")
    public List<VoterResponse> voters(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user) {
        return votes.voters(boardId, user.getUsername());
    }
}
