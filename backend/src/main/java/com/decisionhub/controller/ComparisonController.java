package com.decisionhub.controller;

import com.decisionhub.dto.ComparisonRequest;
import com.decisionhub.dto.ComparisonResponse;
import com.decisionhub.entity.User;
import com.decisionhub.service.ComparisonService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/decisions")
@RequiredArgsConstructor
public class ComparisonController {

    private final ComparisonService comparisonService;

    @GetMapping("/{id}/comparison")
    public ResponseEntity<ComparisonResponse> getComparison(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                comparisonService.getComparison(
                        id,
                        user.getId()
                )
        );
    }

    @PutMapping("/{id}/comparison")
    public ResponseEntity<ComparisonResponse> saveComparison(
            @PathVariable UUID id,
            @Valid @RequestBody ComparisonRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                comparisonService.saveComparison(
                        id,
                        request,
                        user.getId()
                )
        );
    }
}