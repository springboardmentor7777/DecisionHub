package com.decisionhub.controller;

import com.decisionhub.dto.AuthDtos.MessageResponse;
import com.decisionhub.dto.PollDtos.ModeratorPollResponse;
import com.decisionhub.service.PollService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** MODERATOR and ADMIN: enforced in SecurityConfig for /api/moderator/**. */
@RestController
@RequestMapping("/api/moderator")
@RequiredArgsConstructor
public class ModeratorController {
    private final PollService pollService;

    @GetMapping("/ping")
    public MessageResponse ping() { return new MessageResponse("moderator ok"); }

    @GetMapping("/polls")
    public java.util.List<ModeratorPollResponse> communityPolls() {
        return pollService.monitorCommunityPolls();
    }
}
