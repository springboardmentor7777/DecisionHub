
package com.decisionhub.controller;

import com.decisionhub.dto.AnalyticsDtos.AnalyticsSummary;
import com.decisionhub.dto.AnalyticsDtos.DecisionTrend;
import com.decisionhub.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {
    private final AnalyticsService analyticsService;

    @GetMapping("/summary")
    public AnalyticsSummary summary(Authentication auth) {
        return analyticsService.summary(auth.getName());
    }

    @GetMapping("/monthly-trends")
    public List<DecisionTrend> monthlyDecisionTrends(Authentication auth) {
        return analyticsService.monthlyDecisionTrends(auth.getName());
    }
}
