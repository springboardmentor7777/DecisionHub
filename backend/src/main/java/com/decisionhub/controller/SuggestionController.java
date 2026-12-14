
package com.decisionhub.controller;

import com.decisionhub.dto.SuggestionDtos.*;
import com.decisionhub.service.SuggestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/decisions/{decisionId}/suggestions")
@RequiredArgsConstructor
public class SuggestionController {

    private final SuggestionService suggestionService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SuggestionResponse create(
            Authentication authentication,
            @PathVariable Long decisionId,
            @Valid @RequestBody CreateSuggestionRequest request) {

        return suggestionService.create(
                authentication.getName(), decisionId, request);
    }

    @GetMapping
    public List<SuggestionResponse> list(
            Authentication authentication,
            @PathVariable Long decisionId) {

        return suggestionService.list(
                authentication.getName(), decisionId);
    }

    @PatchMapping("/{suggestionId}/status")
    public SuggestionResponse review(
            Authentication authentication,
            @PathVariable Long decisionId,
            @PathVariable Long suggestionId,
            @Valid @RequestBody UpdateSuggestionStatusRequest request) {

        return suggestionService.review(
                authentication.getName(), decisionId, suggestionId, request);
    }
}
