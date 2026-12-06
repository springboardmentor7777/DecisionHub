package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionRequest;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.service.DiscussionService;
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

@WebMvcTest(DiscussionController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("DiscussionController tests")
class DiscussionControllerTest {

    @Autowired MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean DiscussionService discussionService;
    @MockitoBean JwtService jwtService;
    @MockitoBean UserDetailsService userDetailsService;
    @MockitoBean PasswordEncoder passwordEncoder;

    private DiscussionResponse sample() {
        return new DiscussionResponse(
                1L, "API Design", "REST patterns", "Tech",
                List.of("api"), 0, LocalDateTime.now(), "alice@decisionhub.com", 10L, false,
                "SUGGESTION", false, null, null, false, null, false, null);
    }

    @Test
    @DisplayName("POST /api/discussions -> 201 for authenticated user")
    void create_valid_returns201() throws Exception {
        when(discussionService.create(any(DiscussionRequest.class))).thenReturn(sample());

        DiscussionRequest req = new DiscussionRequest();
        req.setTitle("API Design");
        req.setBody("REST patterns");
        req.setCategory("Tech");
        req.setDiscussionType("SUGGESTION");

        mockMvc.perform(post("/api/discussions")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("API Design"))
                .andExpect(jsonPath("$.discussionType").value("SUGGESTION"));
    }

    @Test
    @DisplayName("POST /api/discussions -> 401 when unauthenticated")
    void create_unauthenticated_returns401() throws Exception {
        mockMvc.perform(post("/api/discussions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"A\",\"body\":\"B\",\"category\":\"Tech\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/discussions -> 200 with list")
    void getAll_returns200() throws Exception {
        when(discussionService.getAll(null)).thenReturn(List.of(sample()));

        mockMvc.perform(get("/api/discussions")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    @DisplayName("GET /api/discussions/{id} -> 404 when missing")
    void getById_missing_returns404() throws Exception {
        when(discussionService.getById(99L))
                .thenThrow(new ResourceNotFoundException("Discussion not found"));

        mockMvc.perform(get("/api/discussions/99")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("PUT & DELETE /api/discussions/{id} -> 200 and 204")
    void updateAndDelete_returns200And204() throws Exception {
        when(discussionService.update(eq(1L), any(UpdateDiscussionRequest.class))).thenReturn(sample());
        doNothing().when(discussionService).delete(1L);

        mockMvc.perform(put("/api/discussions/1")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Updated\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/discussions/1")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("PATCH /api/discussions/{id}/lock -> 403 when unauthorized user attempts lock")
    void lock_unauthorized_returns403() throws Exception {
        when(discussionService.lock(1L)).thenThrow(new AccessDeniedException("Forbidden"));

        mockMvc.perform(patch("/api/discussions/1/lock")
                        .with(user("bob@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("PATCH /api/discussions/{id}/highlight -> 200 for authorized moderator")
    void highlight_authorized_returns200() throws Exception {
        DiscussionResponse highlighted = new DiscussionResponse(
                1L, "API Design", "REST patterns", "Tech",
                List.of("api"), 0, LocalDateTime.now(), "alice@decisionhub.com", 10L, false,
                "ADVICE", false, null, null, true, "mod@decisionhub.com", true, LocalDateTime.now());
        when(discussionService.highlight(eq(1L), any(HighlightDiscussionRequest.class)))
                .thenReturn(highlighted);

        mockMvc.perform(patch("/api/discussions/1/highlight")
                        .with(user("mod@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"highlighted\":true,\"expertAdvice\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.highlighted").value(true))
                .andExpect(jsonPath("$.expertAdvice").value(true));
    }
}
