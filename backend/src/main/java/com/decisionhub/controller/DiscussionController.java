package com.decisionhub.controller;

import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.service.DiscussionService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/discussions")
public class DiscussionController {

    private final DiscussionService discussionService;

    public DiscussionController(DiscussionService discussionService) {
        this.discussionService = discussionService;
    }

    // POST /api/discussions
    @PostMapping
    public ResponseEntity<DiscussionResponse> create(
            @Valid @RequestBody DiscussionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(discussionService.create(request));
    }

    // GET /api/discussions?category=Tech
    @GetMapping
    public ResponseEntity<List<DiscussionResponse>> getAll(
            @RequestParam(required = false) String category) {
        return ResponseEntity.ok(discussionService.getAll(category));
    }

    // GET /api/discussions/{id}
    @GetMapping("/{id}")
    public ResponseEntity<DiscussionResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(discussionService.getById(id));
    }
}
