package com.decisionhub.controller;

import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionRequest;
import com.decisionhub.service.DiscussionService;

import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/discussions")
public class DiscussionController {

    private final DiscussionService discussionService;

    public DiscussionController(DiscussionService discussionService) {
        this.discussionService = discussionService;
    }

    // POST /api/discussions
    @PostMapping
    public ResponseEntity<DiscussionResponse> create(
            @Valid @RequestBody DiscussionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(discussionService.create(request));
    }

    // GET /api/discussions?category=Tech&communityId=1&type=SUGGESTION
    @GetMapping
    public ResponseEntity<List<DiscussionResponse>> getAll(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Long communityId,
            @RequestParam(required = false) String type) {
        return ResponseEntity.ok(
                (communityId == null && (type == null || type.isBlank()))
                        ? discussionService.getAll(category)
                        : discussionService.getAll(category, communityId, type));
    }

    // GET /api/discussions/paged?page=0&size=20
    @GetMapping("/paged")
    public ResponseEntity<Page<DiscussionResponse>> getPaged(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Long communityId,
            @RequestParam(required = false) String type,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(discussionService.getPaged(category, communityId, type, pageable));
    }

    // GET /api/discussions/{id}
    @GetMapping("/{id}")
    public ResponseEntity<DiscussionResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(discussionService.getById(id));
    }

    // PUT /api/discussions/{id}
    @PutMapping("/{id}")
    public ResponseEntity<DiscussionResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDiscussionRequest request) {
        return ResponseEntity.ok(discussionService.update(id, request));
    }

    // DELETE /api/discussions/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        discussionService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // PATCH /api/discussions/{id}/lock
    @PatchMapping("/{id}/lock")
    public ResponseEntity<DiscussionResponse> lock(@PathVariable Long id) {
        return ResponseEntity.ok(discussionService.lock(id));
    }

    // PATCH /api/discussions/{id}/unlock
    @PatchMapping("/{id}/unlock")
    public ResponseEntity<DiscussionResponse> unlock(@PathVariable Long id) {
        return ResponseEntity.ok(discussionService.unlock(id));
    }

    // PATCH /api/discussions/{id}/highlight
    @PatchMapping("/{id}/highlight")
    public ResponseEntity<DiscussionResponse> highlight(
            @PathVariable Long id,
            @RequestBody(required = false) HighlightDiscussionRequest request) {
        return ResponseEntity.ok(discussionService.highlight(id, request));
    }

    // PATCH /api/discussions/{id}/expert-advice
    @PatchMapping("/{id}/expert-advice")
    public ResponseEntity<DiscussionResponse> setExpertAdvice(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Boolean> body) {
        boolean expertAdvice = body == null || !Boolean.FALSE.equals(body.get("expertAdvice"));
        return ResponseEntity.ok(discussionService.setExpertAdvice(id, expertAdvice));
    }
}
