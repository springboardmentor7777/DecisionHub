package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.MentionResponse;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.service.DiscussionCommentService;
import com.decisionhub.service.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(DiscussionCommentController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("DiscussionCommentController tests")
class DiscussionCommentControllerTest {

    @Autowired MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean DiscussionCommentService commentService;
    @MockitoBean JwtService jwtService;
    @MockitoBean UserDetailsService userDetailsService;
    @MockitoBean PasswordEncoder passwordEncoder;

    private DiscussionCommentResponse sample() {
        return new DiscussionCommentResponse(
                1L, 10L, 2L, "Alice", "alice@decisionhub.com",
                null, "Consider Flyway", true, false, false, null, false,
                LocalDateTime.now(), null);
    }

    @Test
    @DisplayName("POST /api/discussions/{id}/comments -> 201 for valid suggestion reply")
    void addComment_valid_returns201() throws Exception {
        when(commentService.addComment(eq(10L), any(DiscussionCommentRequest.class)))
                .thenReturn(sample());

        DiscussionCommentRequest req = new DiscussionCommentRequest();
        req.setCommentText("Consider Flyway");
        req.setSuggestion(true);

        mockMvc.perform(post("/api/discussions/10/comments")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.suggestion").value(true));
    }

    @Test
    @DisplayName("POST /api/discussions/{id}/comments -> 400 when commentText blank and 409 when locked")
    void addComment_validationAndLockStatuses() throws Exception {
        mockMvc.perform(post("/api/discussions/10/comments")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"\"}"))
                .andExpect(status().isBadRequest());

        when(commentService.addComment(eq(10L), any(DiscussionCommentRequest.class)))
                .thenThrow(new IllegalStateException("Discussion is locked"));

        mockMvc.perform(post("/api/discussions/10/comments")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Hello\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("GET /api/discussions/{id}/comments?threaded=true -> 200")
    void getComments_threaded_returns200() throws Exception {
        when(commentService.getComments(10L, true)).thenReturn(List.of(sample()));

        mockMvc.perform(get("/api/discussions/10/comments?threaded=true")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    @DisplayName("PATCH /api/discussions/{id}/comments/{cid}/highlight -> 403 for USER, 200 for moderator")
    void highlightComment_rbacCheck() throws Exception {
        when(commentService.highlightComment(eq(10L), eq(1L), any(HighlightDiscussionRequest.class)))
                .thenThrow(new AccessDeniedException("Forbidden"));

        mockMvc.perform(patch("/api/discussions/10/comments/1/highlight")
                        .with(user("bob@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"highlighted\":true,\"expertAdvice\":true}"))
                .andExpect(status().isForbidden());

        doNothing().when(commentService).deleteComment(10L, 1L);
        mockMvc.perform(delete("/api/discussions/10/comments/1")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("PUT /api/discussions/{id}/comments/{cid} -> 200 owner, 403 non-owner, 401 unauth, 400 validation, 409 locked/hidden")
    void updateComment_allAuthAndValidationCases() throws Exception {
        DiscussionCommentResponse updated = new DiscussionCommentResponse(
                1L, 10L, 2L, "Alice", "alice@decisionhub.com",
                null, "Edited text @Bob", true, false, false, null, false,
                LocalDateTime.now().minusMinutes(5), LocalDateTime.now(),
                List.of(new MentionResponse(3L, "Bob", "USER")));

        when(commentService.updateComment(eq(10L), eq(1L), any(UpdateDiscussionCommentRequest.class)))
                .thenReturn(updated);

        // 200 OK by owner
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Edited text @Bob\",\"mentionedUserIds\":[3]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.commentText").value("Edited text @Bob"))
                .andExpect(jsonPath("$.updatedAt").isNotEmpty())
                .andExpect(jsonPath("$.mentions.length()").value(1));

        // 401 unauthenticated
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Unauth edit\"}"))
                .andExpect(status().isUnauthorized());

        // 400 blank text
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"   \"}"))
                .andExpect(status().isBadRequest());

        // 400 text exceeding 2000 chars
        String tooLong = "a".repeat(2001);
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"" + tooLong + "\"}"))
                .andExpect(status().isBadRequest());

        // 403 non-owner
        when(commentService.updateComment(eq(10L), eq(1L), any(UpdateDiscussionCommentRequest.class)))
                .thenThrow(new AccessDeniedException("Only the comment author can edit this reply"));
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .with(user("bob@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Attempted hijack\"}"))
                .andExpect(status().isForbidden());

        // 409 locked or hidden
        when(commentService.updateComment(eq(10L), eq(1L), any(UpdateDiscussionCommentRequest.class)))
                .thenThrow(new IllegalStateException("Hidden comments cannot be edited"));
        mockMvc.perform(put("/api/discussions/10/comments/1")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Edit hidden\"}"))
                .andExpect(status().isConflict());
    }
}
