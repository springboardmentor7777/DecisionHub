package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.UpdateReportRequest;
import com.decisionhub.entity.Report;
import com.decisionhub.security.CommunitySecurity;
import com.decisionhub.service.JwtService;
import com.decisionhub.service.ModerationService;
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
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ModeratorController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("ModeratorController RBAC & endpoint tests")
class ModeratorControllerTest {

    @Autowired MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean ModerationService moderationService;
    @MockitoBean(name = "communitySecurity") CommunitySecurity communitySecurity;
    @MockitoBean JwtService jwtService;
    @MockitoBean UserDetailsService userDetailsService;
    @MockitoBean PasswordEncoder passwordEncoder;

    private Report stubReport() {
        Report r = new Report();
        r.setReportId(1L);
        r.setTargetType("DECISION");
        r.setTargetId(5L);
        r.setReason("Spam");
        r.setStatus("RESOLVED");
        r.setCreatedAt(LocalDateTime.now());
        return r;
    }

    @Test
    @DisplayName("GET /api/moderator/reports -> 401 when unauthenticated")
    void getReports_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/moderator/reports"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/moderator/reports -> 403 for ordinary USER with no moderated communities")
    void getReports_ordinaryUser_returns403() throws Exception {
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("bob@decisionhub.com"))
                .thenReturn(Set.of());

        mockMvc.perform(get("/api/moderator/reports")
                        .with(user("bob@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/moderator/reports -> 403 when moderator requests another community")
    void getReports_crossCommunity_returns403() throws Exception {
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("moda@decisionhub.com"))
                .thenReturn(Set.of(10L));
        when(moderationService.getModeratorReports(20L))
                .thenThrow(new AccessDeniedException("Forbidden"));

        mockMvc.perform(get("/api/moderator/reports?communityId=20")
                        .with(user("moda@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/moderator/reports -> 200 for assigned community moderator")
    void getReports_assignedModerator_returns200() throws Exception {
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("moda@decisionhub.com"))
                .thenReturn(Set.of(10L));
        when(moderationService.getModeratorReports(10L)).thenReturn(List.of(stubReport()));

        mockMvc.perform(get("/api/moderator/reports?communityId=10")
                        .with(user("moda@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    @DisplayName("PATCH /api/moderator/reports/{id} -> 200 for ADMIN globally")
    void reviewReport_admin_returns200() throws Exception {
        when(communitySecurity.isAdmin(any())).thenReturn(true);
        when(moderationService.reviewReport(eq(1L), eq("RESOLVED"), eq("Removed spam"), eq(true)))
                .thenReturn(stubReport());

        UpdateReportRequest req = new UpdateReportRequest();
        req.setStatus("RESOLVED");
        req.setResolutionNote("Removed spam");
        req.setHideTarget(true);

        mockMvc.perform(patch("/api/moderator/reports/1")
                        .with(user("admin@decisionhub.com").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    @DisplayName("PATCH /api/moderator/content/{type}/{id}/hide -> 403 when cross-community moderator acts")
    void hideContent_crossCommunity_returns403() throws Exception {
        when(communitySecurity.isAdmin(any())).thenReturn(false);
        when(communitySecurity.getModeratedCommunityIds("moda@decisionhub.com"))
                .thenReturn(Set.of(10L));
        doThrow(new AccessDeniedException("Forbidden"))
                .when(moderationService).setContentHidden("DISCUSSION", 99L, true);

        mockMvc.perform(patch("/api/moderator/content/DISCUSSION/99/hide")
                        .with(user("moda@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());
    }
}
