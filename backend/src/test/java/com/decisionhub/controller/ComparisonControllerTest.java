package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.ComparisonSessionRequest;
import com.decisionhub.dto.ComparisonSessionResponse;
import com.decisionhub.dto.ScoreUpdateRequest;
import com.decisionhub.service.ComparisonService;
import com.decisionhub.service.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ComparisonController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("ComparisonController tests")
class ComparisonControllerTest {

    @Autowired MockMvc mockMvc;
    private final ObjectMapper mapper = new ObjectMapper();

    @MockitoBean ComparisonService comparisonService;
    @MockitoBean JwtService jwtService;
    @MockitoBean UserDetailsService userDetailsService;
    @MockitoBean PasswordEncoder passwordEncoder;

    private ComparisonSessionResponse stubResponse() {
        ComparisonSessionResponse resp = new ComparisonSessionResponse();
        resp.setSessionId(1L);
        resp.setTitle("Test Comparison");
        resp.setCreatedByEmail("alice@test.com");
        resp.setCreatedAt(LocalDateTime.now());
        resp.setItems(Collections.emptyList());
        resp.setCriteria(Collections.emptyList());
        resp.setScores(Collections.emptyList());
        return resp;
    }

    private ComparisonSessionRequest buildRequest() {
        ComparisonSessionRequest req = new ComparisonSessionRequest();
        req.setTitle("Test");

        ComparisonSessionRequest.ItemRequest i1 = new ComparisonSessionRequest.ItemRequest();
        i1.setItemName("Option A");
        ComparisonSessionRequest.ItemRequest i2 = new ComparisonSessionRequest.ItemRequest();
        i2.setItemName("Option B");
        req.setItems(List.of(i1, i2));

        ComparisonSessionRequest.CriterionRequest c1 = new ComparisonSessionRequest.CriterionRequest();
        c1.setCriterionName("Cost");
        c1.setWeight(2);
        req.setCriteria(List.of(c1));
        return req;
    }

    @Test
    @DisplayName("POST /api/comparisons → 201 for authenticated user")
    void create_authenticated_returns201() throws Exception {
        when(comparisonService.createSession(any())).thenReturn(stubResponse());

        mockMvc.perform(post("/api/comparisons")
                        .with(user("alice@test.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(buildRequest())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sessionId").value(1));
    }

    @Test
    @DisplayName("POST /api/comparisons → 401 for unauthenticated")
    void create_unauthenticated_returns401() throws Exception {
        mockMvc.perform(post("/api/comparisons")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(buildRequest())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /api/comparisons → 400 for missing title")
    void create_missingTitle_returns400() throws Exception {
        ComparisonSessionRequest req = buildRequest();
        req.setTitle("");  // invalid

        mockMvc.perform(post("/api/comparisons")
                        .with(user("alice@test.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("GET /api/comparisons → 200 returns list")
    void getAll_returns200() throws Exception {
        when(comparisonService.getMySessions()).thenReturn(List.of(stubResponse()));

        mockMvc.perform(get("/api/comparisons")
                        .with(user("alice@test.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    @DisplayName("GET /api/comparisons/{id} → 200")
    void getById_returns200() throws Exception {
        when(comparisonService.getSession(1L)).thenReturn(stubResponse());

        mockMvc.perform(get("/api/comparisons/1")
                        .with(user("alice@test.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId").value(1));
    }

    @Test
    @DisplayName("GET /api/comparisons/{id} → 404 when not found")
    void getById_notFound_returns404() throws Exception {
        when(comparisonService.getSession(99L))
                .thenThrow(new IllegalArgumentException("Comparison not found"));

        mockMvc.perform(get("/api/comparisons/99")
                        .with(user("alice@test.com").roles("USER")))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("PUT /api/comparisons/{id}/scores → 200 upserts score")
    void updateScore_returns200() throws Exception {
        when(comparisonService.updateScore(eq(1L), any())).thenReturn(stubResponse());

        ScoreUpdateRequest req = new ScoreUpdateRequest();
        req.setItemId(1L); req.setCriterionId(1L); req.setScore(4);

        mockMvc.perform(put("/api/comparisons/1/scores")
                        .with(user("alice@test.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("PUT /api/comparisons/{id}/scores → 400 for score > 5")
    void updateScore_outOfRange_returns400() throws Exception {
        ScoreUpdateRequest req = new ScoreUpdateRequest();
        req.setItemId(1L); req.setCriterionId(1L); req.setScore(10); // invalid

        mockMvc.perform(put("/api/comparisons/1/scores")
                        .with(user("alice@test.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("DELETE /api/comparisons/{id} → 204")
    void delete_returns204() throws Exception {
        doNothing().when(comparisonService).deleteSession(1L);

        mockMvc.perform(delete("/api/comparisons/1")
                        .with(user("alice@test.com").roles("USER")))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("DELETE /api/comparisons/{id} → 403 for non-owner")
    void delete_nonOwner_returns403() throws Exception {
        doThrow(new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "Not owner"))
                .when(comparisonService).deleteSession(1L);

        mockMvc.perform(delete("/api/comparisons/1")
                        .with(user("bob@test.com").roles("USER")))
                .andExpect(status().isForbidden());
    }
}
