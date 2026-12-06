package com.decisionhub.controller;

import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.service.DiscussionCommentService;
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
@RequestMapping("/api/discussions/{discussionId}/comments")
public class DiscussionCommentController {

    private final DiscussionCommentService commentService;

    public DiscussionCommentController(DiscussionCommentService commentService) {
        this.commentService = commentService;
    }

    @PostMapping
    public ResponseEntity<DiscussionCommentResponse> addComment(
            @PathVariable Long discussionId,
            @Valid @RequestBody DiscussionCommentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(commentService.addComment(discussionId, request));
    }

    @GetMapping
    public ResponseEntity<List<DiscussionCommentResponse>> getComments(
            @PathVariable Long discussionId,
            @RequestParam(defaultValue = "false") boolean threaded) {
        return ResponseEntity.ok(commentService.getComments(discussionId, threaded));
    }

    @GetMapping("/paged")
    public ResponseEntity<Page<DiscussionCommentResponse>> getPagedComments(
            @PathVariable Long discussionId,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(commentService.getPagedRootComments(discussionId, pageable));
    }

    @PutMapping("/{commentId}")
    public ResponseEntity<DiscussionCommentResponse> updateComment(
            @PathVariable Long discussionId,
            @PathVariable Long commentId,
            @Valid @RequestBody UpdateDiscussionCommentRequest request) {
        return ResponseEntity.ok(commentService.updateComment(discussionId, commentId, request));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<Void> deleteComment(
            @PathVariable Long discussionId,
            @PathVariable Long commentId) {
        commentService.deleteComment(discussionId, commentId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{commentId}/highlight")
    public ResponseEntity<DiscussionCommentResponse> highlightComment(
            @PathVariable Long discussionId,
            @PathVariable Long commentId,
            @RequestBody(required = false) HighlightDiscussionRequest request) {
        return ResponseEntity.ok(commentService.highlightComment(discussionId, commentId, request));
    }

    @PatchMapping("/{commentId}/expert-advice")
    public ResponseEntity<DiscussionCommentResponse> setExpertAdvice(
            @PathVariable Long discussionId,
            @PathVariable Long commentId,
            @RequestBody(required = false) Map<String, Boolean> body) {
        boolean expertAdvice = body == null || !Boolean.FALSE.equals(body.get("expertAdvice"));
        return ResponseEntity.ok(commentService.setExpertAdvice(discussionId, commentId, expertAdvice));
    }
}
