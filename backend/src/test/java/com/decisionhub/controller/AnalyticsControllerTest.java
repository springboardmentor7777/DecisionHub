package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.CommunityAnalyticsResponse;
import com.decisionhub.dto.CommunitySummaryMetric;
import com.decisionhub.dto.DiscussionAnalyticsResponse;
import com.decisionhub.dto.PlatformAnalyticsResponse;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.security.CommunitySecurity;
import com.decisionhub.service.AnalyticsService;
import com.decisionhub.service.JwtService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(AnalyticsController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("AnalyticsController security & endpoint tests")
class AnalyticsControllerTest {

    @Autowired private MockMvc mockMvc;

    @MockitoBean private AnalyticsService analyticsService;
    @MockitoBean(name = "communitySecurity") private CommunitySecurity communitySecurity;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserDetailsService userDetailsService;
    @MockitoBean private PasswordEncoder passwordEncoder;

    private DiscussionAnalyticsResponse sampleDiscussionAnalytics(Long communityId) {
        return new DiscussionAnalyticsResponse(
                communityId,
                LocalDate.now().minusDays(29),
                LocalDate.now(),
                5L,
                Map.of("DISCUSSION", 2L, "SUGGESTION", 2L, "ADVICE", 1L),
                10L,
                4L,
                1L,
                3L,
                2L,
                1L,
                1L,
                2.0);
    }

    @Test
    @DisplayName("Anonymous requests to analytics endpoints return 401")
    void anonymous_returns401() throws Exception {
        mockMvc.perform(get("/api/admin/analytics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/analytics/communities")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/communities/1/analytics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/discussions/analytics")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Ordinary USER is forbidden (403) from platform admin analytics")
    void user_adminAnalytics_returns403() throws Exception {
        mockMvc.perform(get("/api/admin/analytics")
                        .with(user("user@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/analytics/communities")
                        .with(user("user@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("ADMIN receives 200 on platform analytics and paginated community metrics")
    void admin_platformAnalytics_returns200() throws Exception {
        DiscussionAnalyticsResponse disc = sampleDiscussionAnalytics(null);
        PlatformAnalyticsResponse res = new PlatformAnalyticsResponse(
                LocalDate.now().minusDays(6),
                LocalDate.now(),
                20L, 11L, 3L, 8L, 6L, 5L, 42L, 18L, 1L,
                4L, 3L, 2L, 15L, 9L,
                Map.of("USER", 19L, "ADMIN", 1L),
                List.of(),
                List.of(),
                disc);

        when(analyticsService.getPlatformAnalytics(any(), any(), any())).thenReturn(res);
        when(analyticsService.getPlatformCommunityMetrics(any()))
                .thenReturn(new PageImpl<>(List.of(
                        new CommunitySummaryMetric(1L, "Engineering", 10L, 2L, 4L, 3L, 20L)),
                        PageRequest.of(0, 20), 1));

        mockMvc.perform(get("/api/admin/analytics")
                        .param("days", "7")
                        .with(user("admin@decisionhub.com").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(20))
                .andExpect(jsonPath("$.activeUsers").value(11))
                .andExpect(jsonPath("$.totalVotes").value(42))
                .andExpect(jsonPath("$.discussionAnalytics.countByType.SUGGESTION").value(2));

        mockMvc.perform(get("/api/admin/analytics/communities")
                        .with(user("admin@decisionhub.com").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].communityName").value("Engineering"))
                .andExpect(jsonPath("$.content[0].memberCount").value(10));
    }

    @Test
    @DisplayName("Community analytics: assigned moderator allowed (200), other community moderator forbidden (403)")
    void communityAnalytics_moderatorScoping() throws Exception {
        CommunityAnalyticsResponse commRes = new CommunityAnalyticsResponse(
                10L, "Alpha", LocalDate.now().minusDays(29), LocalDate.now(),
                5L, 1L, 1L, 3L, 2L, 5L, 12L, 14L, 0L,
                2L, 3L, 8L, 6L,
                sampleDiscussionAnalytics(10L), List.of());

        when(communitySecurity.canModerate(eq(10L), any())).thenReturn(true);
        when(communitySecurity.canModerate(eq(20L), any())).thenReturn(false);
        when(communitySecurity.canModerate(eq(999L), any()))
                .thenThrow(new ResourceNotFoundException("Community not found"));
        when(analyticsService.getCommunityAnalytics(eq(10L), any(), any(), any())).thenReturn(commRes);

        mockMvc.perform(get("/api/communities/10/analytics")
                        .with(user("mod@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.communityName").value("Alpha"))
                .andExpect(jsonPath("$.memberCount").value(5))
                .andExpect(jsonPath("$.pendingJoinRequests").value(1));

        mockMvc.perform(get("/api/communities/20/analytics")
                        .with(user("mod@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/communities/999/analytics")
                        .with(user("mod@decisionhub.com").roles("USER")))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("Discussion analytics respects private community access (403) and date validation (400)")
    void discussionAnalytics_accessAndValidation() throws Exception {
        when(analyticsService.getDiscussionAnalytics(eq(10L), any(), any(), any()))
                .thenReturn(sampleDiscussionAnalytics(10L));
        when(analyticsService.getDiscussionAnalytics(eq(30L), any(), any(), any()))
                .thenThrow(new AccessDeniedException("Private community"));
        when(analyticsService.getDiscussionAnalytics(eq(null), any(), any(), eq(-5)))
                .thenThrow(new IllegalArgumentException("days must be between 1 and 366"));

        mockMvc.perform(get("/api/discussions/analytics")
                        .param("communityId", "10")
                        .with(user("member@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDiscussions").value(5))
                .andExpect(jsonPath("$.highlightedDiscussions").value(2));

        mockMvc.perform(get("/api/discussions/analytics")
                        .param("communityId", "30")
                        .with(user("outsider@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/discussions/analytics")
                        .param("days", "-5")
                        .with(user("member@decisionhub.com").roles("USER")))
                .andExpect(status().isBadRequest());
    }
}
