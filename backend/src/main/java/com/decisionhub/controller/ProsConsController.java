package com.decisionhub.controller;
import com.decisionhub.entity.ProsCons;
import com.decisionhub.repository.OptionRepository;
import com.decisionhub.repository.ProsConsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@RestController @RequestMapping("/api/pros-cons") @RequiredArgsConstructor
public class ProsConsController {
    private final ProsConsRepository prosConsRepository;
    private final OptionRepository optionRepository;

    @PostMapping
    public ResponseEntity<ProsCons> addProsCons(@RequestBody Map<String, String> request) {
        ProsCons pc = ProsCons.builder()
            .option(optionRepository.findById(UUID.fromString(request.get("optionId"))).orElseThrow())
            .type(request.get("type"))
            .text(request.get("text"))
            .createdBy(UUID.fromString("00000000-0000-0000-0000-000000000000"))
            .createdAt(LocalDateTime.now())
            .build();
        return ResponseEntity.ok(prosConsRepository.save(pc));
    }
}