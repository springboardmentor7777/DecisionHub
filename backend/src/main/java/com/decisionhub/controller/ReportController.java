package com.decisionhub.controller;

import com.decisionhub.dto.ReportDtos.DecisionReport;
import com.decisionhub.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/decisions/{decisionId}/report")
@RequiredArgsConstructor
public class ReportController {
    private final ReportService reportService;

    @GetMapping
    public DecisionReport generate(Authentication auth, @PathVariable Long decisionId) {
        return reportService.generate(auth.getName(), decisionId);
    }
}
