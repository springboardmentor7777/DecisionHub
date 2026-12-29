package com.decisionhub.controller;

import com.decisionhub.dto.*;
import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import com.decisionhub.service.BoardAccess;
import com.decisionhub.service.ComparisonService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ComparisonController {
    private final ComparisonService comparisons;
    private final BoardAccess access;
    private final ComparisonFactorRepository factors;
    private final OptionRepository options;
    private final OptionScoreRepository scores;

    @GetMapping("/decisions/{id}/comparison")
    public ComparisonResponse get(@PathVariable UUID id, @AuthenticationPrincipal User actor) {
        return comparisons.getComparison(id, actor.getId());
    }

    @PutMapping("/decisions/{id}/comparison")
    public ComparisonResponse save(@PathVariable UUID id, @AuthenticationPrincipal User actor,
                                   @Valid @RequestBody ComparisonRequest body) {
        return comparisons.saveComparison(id, body, actor.getId());
    }

    public record FactorInput(@NotBlank @Size(max=100) String name, @NotNull @Min(1) @Max(5) Integer weight) {}
    public record ScoreInput(@NotNull UUID factorId, @NotNull @Min(1) @Max(5) Integer score) {}

    @PostMapping("/decisions/{id}/factors")
    @Transactional
    public Map<String,Object> addFactor(@PathVariable UUID id, @AuthenticationPrincipal User actor,
                                         @Valid @RequestBody FactorInput body) {
        Decision board = access.read(id, actor);
        access.requireOwner(board, actor);
        if (factors.existsByDecision_IdAndNameIgnoreCase(id, body.name().trim())) {
            throw new ResponseStatusException(CONFLICT, "Factor already exists");
        }
        var factor = factors.save(ComparisonFactor.builder().decision(board)
                .name(body.name().trim()).weight(BigDecimal.valueOf(body.weight())).build());
        return Map.of("id", factor.getId(), "name", factor.getName(), "weight", factor.getWeight());
    }

    @PostMapping("/options/{id}/scores")
    @Transactional
    public Map<String,Object> score(@PathVariable UUID id, @AuthenticationPrincipal User actor,
                                    @Valid @RequestBody ScoreInput body) {
        var option = options.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        access.requireOwner(option.getDecision(), actor);
        var factor = factors.findById(body.factorId()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (!factor.getDecision().getId().equals(option.getDecision().getId())) {
            throw new ResponseStatusException(BAD_REQUEST, "Factor belongs to another decision");
        }
        var score = scores.findByOption_IdAndFactor_Id(id, body.factorId())
                .orElseGet(() -> OptionScore.builder().option(option).factor(factor).build());
        score.setScore(body.score());
        return Map.of("id", scores.save(score).getId(), "score", body.score());
    }
}
