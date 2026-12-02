package com.decisionhub.controller;

import com.decisionhub.entity.Decision;
import com.decisionhub.service.DecisionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/decisions")
@RequiredArgsConstructor
public class DecisionController {

    private final DecisionService decisionService;

    @PostMapping
    public ResponseEntity<?> createDecision(@RequestBody Map<String, Object> request) {
        String title = (String) request.get("title");
        String description = (String) request.get("description");
        String pollType = (String) request.get("pollType");
        UUID userId = UUID.fromString("00000000-0000-0000-0000-000000000000");

        Decision decision = decisionService.createDecision(title, description, pollType, userId, null);
        return ResponseEntity.status(201).body(decision);
    }
}