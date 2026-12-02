package com.decisionhub.controller;

import com.decisionhub.dto.ApiDtos.ComparisonResponse;
import com.decisionhub.dto.ApiDtos.CriterionRequest;
import com.decisionhub.dto.ApiDtos.CriterionResponse;
import com.decisionhub.dto.ApiDtos.RatingsRequest;
import com.decisionhub.service.ComparisonService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/boards/{boardId}")
public class ComparisonController {
    private final ComparisonService comparison;

    public ComparisonController(ComparisonService comparison) {
        this.comparison = comparison;
    }

    @GetMapping("/criteria")
    public List<CriterionResponse> criteria(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user) {
        return comparison.criteria(boardId, user == null ? null : user.getUsername());
    }

    @PostMapping("/criteria")
    @ResponseStatus(HttpStatus.CREATED)
    public CriterionResponse addCriterion(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user,
                                          @Valid @RequestBody CriterionRequest request) {
        return comparison.addCriterion(boardId, user.getUsername(), request);
    }

    @PostMapping("/criteria/defaults")
    public List<CriterionResponse> addStandardCriteria(@PathVariable Long boardId,
                                                       @AuthenticationPrincipal UserDetails user) {
        return comparison.addStandardCriteria(boardId, user.getUsername());
    }

    @PutMapping("/criteria/{criterionId}")
    public CriterionResponse updateCriterion(@PathVariable Long boardId, @PathVariable Long criterionId,
                                             @AuthenticationPrincipal UserDetails user,
                                             @Valid @RequestBody CriterionRequest request) {
        return comparison.updateCriterion(boardId, criterionId, user.getUsername(), request);
    }

    @DeleteMapping("/criteria/{criterionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCriterion(@PathVariable Long boardId, @PathVariable Long criterionId,
                                @AuthenticationPrincipal UserDetails user) {
        comparison.deleteCriterion(boardId, criterionId, user.getUsername());
    }

    @PutMapping("/options/{optionId}/ratings")
    public ComparisonResponse setRatings(@PathVariable Long boardId, @PathVariable Long optionId,
                                         @AuthenticationPrincipal UserDetails user,
                                         @Valid @RequestBody RatingsRequest request) {
        return comparison.setRatings(boardId, optionId, user.getUsername(), request);
    }

    @GetMapping("/comparison")
    public ComparisonResponse comparison(@PathVariable Long boardId, @AuthenticationPrincipal UserDetails user) {
        return comparison.comparison(boardId, user == null ? null : user.getUsername());
    }
}
