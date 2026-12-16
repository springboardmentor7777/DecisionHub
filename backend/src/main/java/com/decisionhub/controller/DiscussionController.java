package com.decisionhub.controller;
import com.decisionhub.dto.DiscussionDtos.ExpertAdviceRequest;
import com.decisionhub.dto.DiscussionDtos.CommentResponse;
import com.decisionhub.dto.DiscussionDtos.CreateCommentRequest;
import com.decisionhub.service.DiscussionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/decisions/{decisionId}/comments")
@RequiredArgsConstructor
public class DiscussionController {
    private final DiscussionService discussionService;

    @GetMapping
    public List<CommentResponse> list(Authentication auth, @PathVariable Long decisionId) {
        return discussionService.list(auth.getName(), decisionId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse create(Authentication auth, @PathVariable Long decisionId,
                                  @Valid @RequestBody CreateCommentRequest request) {
        return discussionService.create(auth.getName(), decisionId, request);
    }

    @DeleteMapping("/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable Long decisionId,
                       @PathVariable Long commentId) {
        discussionService.delete(auth.getName(), decisionId, commentId);
    }
    @PutMapping("/{commentId}")
public CommentResponse update(
        Authentication auth,
        @PathVariable Long decisionId,
        @PathVariable Long commentId,
        @Valid @RequestBody CreateCommentRequest request) {

    return discussionService.update(
            auth.getName(), decisionId, commentId, request);
}
@PatchMapping("/{commentId}/expert-advice")
public CommentResponse updateExpertAdvice(
        Authentication auth,
        @PathVariable Long decisionId,
        @PathVariable Long commentId,
        @RequestBody ExpertAdviceRequest request) {

    return discussionService.updateExpertAdvice(
            auth.getName(),
            decisionId,
            commentId,
            request.expertAdvice()
    );
}
}
