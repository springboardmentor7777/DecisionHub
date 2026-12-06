package com.decisionhub.controller;

import com.decisionhub.entity.User;
import com.decisionhub.service.OptionService;
import com.decisionhub.service.OptionService.OptionResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/options")
@RequiredArgsConstructor
public class OptionController {

    private final OptionService optionService;

    public record CreateRequest(
            UUID decisionId,
            String optionText) {}

    public record UpdateRequest(
            String optionText) {}

    @PostMapping
    public ResponseEntity<OptionResponse> addOption(
            @RequestBody CreateRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.status(201).body(
                optionService.addOption(
                        request.decisionId(),
                        request.optionText(),
                        user.getId()));
    }

    @GetMapping("/decision/{decisionId}")
    public ResponseEntity<List<OptionResponse>> getOptions(
            @PathVariable UUID decisionId,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                optionService.getOptions(
                        decisionId, user.getId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OptionResponse> getOption(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                optionService.getOption(id, user.getId()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<OptionResponse> updateOption(
            @PathVariable UUID id,
            @RequestBody UpdateRequest request,
            @AuthenticationPrincipal User user) {

        return ResponseEntity.ok(
                optionService.updateOption(
                        id,
                        request.optionText(),
                        user.getId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOption(
            @PathVariable UUID id,
            @AuthenticationPrincipal User user) {

        optionService.deleteOption(id, user.getId());

        return ResponseEntity.noContent().build();
    }
}