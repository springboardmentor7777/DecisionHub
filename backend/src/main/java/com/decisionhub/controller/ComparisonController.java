package com.decisionhub.controller;

import com.decisionhub.entity.ComparisonFactor;
import com.decisionhub.entity.OptionScore;
import com.decisionhub.repository.ComparisonFactorRepository;
import com.decisionhub.repository.DecisionRepository;
import com.decisionhub.repository.OptionRepository;
import com.decisionhub.repository.OptionScoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class ComparisonController {

        private final ComparisonFactorRepository factorRepository;
        private final OptionScoreRepository scoreRepository;
        private final DecisionRepository decisionRepository;
        private final OptionRepository optionRepository;

        @PostMapping("/api/decisions/{id}/factors")
        public ResponseEntity<ComparisonFactor> addFactor(@PathVariable UUID id,
                        @RequestBody Map<String, Object> request) {
                ComparisonFactor factor = ComparisonFactor.builder()
                                .decision(decisionRepository.findById(id).orElseThrow())
                                .name((String) request.get("name"))
                                .weight(new java.math.BigDecimal(request.get("weight").toString()))
                                .build();
                return ResponseEntity.ok(factorRepository.save(factor));
        }

        @PostMapping("/api/options/{id}/scores")
        public ResponseEntity<OptionScore> scoreOption(@PathVariable UUID id,
                        @RequestBody Map<String, Object> request) {
                OptionScore score = OptionScore.builder()
                                .option(optionRepository.findById(id).orElseThrow())
                                .factor(factorRepository.findById(UUID.fromString((String) request.get("factorId")))
                                                .orElseThrow())
                                .score(Integer.valueOf(request.get("score").toString()))
                                .build();
                return ResponseEntity.ok(scoreRepository.save(score));
        }
}
