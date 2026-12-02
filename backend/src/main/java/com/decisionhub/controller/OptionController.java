package com.decisionhub.controller;

import com.decisionhub.entity.Option;
import com.decisionhub.service.OptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/options")
@RequiredArgsConstructor
public class OptionController {
    private final OptionService optionService;

    @PostMapping
    public ResponseEntity<Option> addOption(@RequestBody Map<String, String> request) {
        UUID decisionId = UUID.fromString(request.get("decisionId"));
        String optionText = request.get("optionText");
        return ResponseEntity.ok(optionService.addOption(decisionId, optionText));
    }
}