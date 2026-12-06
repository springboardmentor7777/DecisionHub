package com.decisionhub.controller;

import com.decisionhub.config.PasswordConfig;
import com.decisionhub.config.SecurityConfig;
import com.decisionhub.dto.DeviceTokenResponse;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.service.DeviceTokenService;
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
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(DeviceTokenController.class)
@Import({SecurityConfig.class, PasswordConfig.class})
@DisplayName("DeviceTokenController tests")
class DeviceTokenControllerTest {

    @Autowired private MockMvc mockMvc;

    @MockitoBean private DeviceTokenService deviceTokenService;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserDetailsService userDetailsService;
    @MockitoBean private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("POST /api/notifications/devices -> 201 returns masked token")
    void registerToken_valid_returns201() throws Exception {
        DeviceTokenResponse response = new DeviceTokenResponse(
                12L, "abcd...wxyz", "WEB", "Chrome", true, LocalDateTime.now(), null);
        when(deviceTokenService.registerToken(eq("alice@decisionhub.com"), any())).thenReturn(response);

        mockMvc.perform(post("/api/notifications/devices")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fcmToken", "abcd-secret-token-value-wxyz",
                                "platform", "WEB",
                                "deviceName", "Chrome"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tokenId").value(12))
                .andExpect(jsonPath("$.maskedToken").value("abcd...wxyz"))
                .andExpect(jsonPath("$.platform").value("WEB"));
    }

    @Test
    @DisplayName("POST /api/notifications/devices -> 400 when token blank")
    void registerToken_blankToken_returns400() throws Exception {
        mockMvc.perform(post("/api/notifications/devices")
                        .with(user("alice@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fcmToken\":\"\",\"platform\":\"WEB\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /api/notifications/devices -> 401 when unauthenticated")
    void registerToken_unauthenticated_returns401() throws Exception {
        mockMvc.perform(post("/api/notifications/devices")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fcmToken\":\"abcd12345678\",\"platform\":\"WEB\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /api/notifications/devices -> 403 when token belongs to another user")
    void registerToken_ownedByAnother_returns403() throws Exception {
        when(deviceTokenService.registerToken(eq("bob@decisionhub.com"), any()))
                .thenThrow(new AccessDeniedException("Device token belongs to another user"));

        mockMvc.perform(post("/api/notifications/devices")
                        .with(user("bob@decisionhub.com").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fcmToken\":\"abcd-secret-token-value-wxyz\",\"platform\":\"WEB\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/notifications/devices -> 200 lists caller active tokens")
    void listOwnTokens_returns200() throws Exception {
        DeviceTokenResponse response = new DeviceTokenResponse(
                12L, "abcd...wxyz", "ANDROID", "Pixel", true, LocalDateTime.now(), null);
        when(deviceTokenService.listActiveTokens("alice@decisionhub.com"))
                .thenReturn(List.of(response));

        mockMvc.perform(get("/api/notifications/devices")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].maskedToken").value("abcd...wxyz"));
    }

    @Test
    @DisplayName("DELETE /api/notifications/devices/{tokenId} -> 204 for owner, 403 for non-owner, 404 when missing")
    void deleteById_ownershipAndNotFound() throws Exception {
        doNothing().when(deviceTokenService).removeTokenById(12L, "alice@decisionhub.com");
        doThrow(new AccessDeniedException("Forbidden"))
                .when(deviceTokenService).removeTokenById(12L, "bob@decisionhub.com");
        doThrow(new ResourceNotFoundException("Not found"))
                .when(deviceTokenService).removeTokenById(999L, "alice@decisionhub.com");

        mockMvc.perform(delete("/api/notifications/devices/12")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNoContent());

        mockMvc.perform(delete("/api/notifications/devices/12")
                        .with(user("bob@decisionhub.com").roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/notifications/devices/999")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("DELETE /api/notifications/devices?token=... -> 204 for owner")
    void deleteByTokenValue_returns204() throws Exception {
        doNothing().when(deviceTokenService).removeTokenByValue("tok-123456", "alice@decisionhub.com");

        mockMvc.perform(delete("/api/notifications/devices")
                        .param("token", "tok-123456")
                        .with(user("alice@decisionhub.com").roles("USER")))
                .andExpect(status().isNoContent());
    }
}
