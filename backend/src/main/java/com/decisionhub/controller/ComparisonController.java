package com.decisionhub.controller;

import com.decisionhub.dto.ComparisonSessionRequest;
import com.decisionhub.dto.ComparisonSessionResponse;
import com.decisionhub.dto.ScoreUpdateRequest;
import com.decisionhub.service.ComparisonService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/comparisons")
public class ComparisonController {

    private final ComparisonService comparisonService;

    public ComparisonController(ComparisonService comparisonService) {
        this.comparisonService = comparisonService;
    }

    // POST /api/comparisons
    @PostMapping
    public ResponseEntity<ComparisonSessionResponse> createComparison(
            @Valid @RequestBody ComparisonSessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(comparisonService.createSession(request));
    }

    // GET /api/comparisons — returns current user's comparisons
    @GetMapping
    public ResponseEntity<List<ComparisonSessionResponse>> getMyComparisons() {
        return ResponseEntity.ok(comparisonService.getMySessions());
    }

    // GET /api/comparisons/{id}
    @GetMapping("/{id}")
    public ResponseEntity<ComparisonSessionResponse> getComparison(@PathVariable Long id) {
        return ResponseEntity.ok(comparisonService.getSession(id));
    }

    // PUT /api/comparisons/{id}/scores — upsert a score for item × criterion
    @PutMapping("/{id}/scores")
    public ResponseEntity<ComparisonSessionResponse> updateScore(
            @PathVariable Long id,
            @Valid @RequestBody ScoreUpdateRequest request) {
        return ResponseEntity.ok(comparisonService.updateScore(id, request));
    }

    // DELETE /api/comparisons/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteComparison(@PathVariable Long id) {
        comparisonService.deleteSession(id);
        return ResponseEntity.noContent().build();
    }
}
