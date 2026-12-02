package com.decisionhub.controller;

import com.decisionhub.entity.Community;
import com.decisionhub.repository.CommunityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/communities")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityRepository communityRepository;

    // GET all communities
    @GetMapping
    public ResponseEntity<List<Community>> getAllCommunities() {
        return ResponseEntity.ok(communityRepository.findAll());
    }

    // POST create a new community
    @PostMapping
    public ResponseEntity<Community> createCommunity(@RequestBody Map<String, String> request) {
        Community community = Community.builder()
                .name(request.get("name"))
                .description(request.get("description"))
                .createdBy(UUID.fromString("00000000-0000-0000-0000-000000000000")) // TODO: Get from JWT
                .createdAt(LocalDateTime.now())
                .build();
        return ResponseEntity.status(201).body(communityRepository.save(community));
    }
}