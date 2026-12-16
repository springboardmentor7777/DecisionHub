package com.decisionhub;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.decisionhub.dto.ApiDtos.AuthResponse;
import com.decisionhub.entity.AppUser;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.service.AuthService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountLockoutApiTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository users;
    @Autowired private AuthService authService;

    @Test
    void locksOnThirdFailureAndAllowsLoginAfterLockExpires() throws Exception {
        String email = "lockout-" + UUID.randomUUID() + "@example.com";
        register(email);

        login(email, "wrong-password").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Invalid email or password"));
        login(email, "wrong-password").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Invalid email or password"));
        login(email, "wrong-password").andExpect(status().isLocked())
                .andExpect(jsonPath("$.error").value("Account is temporarily locked. Try again in 15 minutes."));

        AppUser lockedUser = users.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(3, lockedUser.getFailedLoginAttempts());
        assertTrue(lockedUser.getLockedUntil().isAfter(Instant.now().plus(Duration.ofMinutes(14))));
        login(email, "password123").andExpect(status().isLocked());

        lockedUser.setLockedUntil(Instant.now().minusSeconds(1));
        users.saveAndFlush(lockedUser);
        login(email, "password123").andExpect(status().isOk());

        AppUser authenticatedUser = users.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(0, authenticatedUser.getFailedLoginAttempts());
        assertNull(authenticatedUser.getLockedUntil());
    }

    @Test
    void unknownEmailDoesNotCreateAnAccountOrLockoutAndOauthLoginIgnoresPasswordLock() throws Exception {
        String unknownEmail = "unknown-" + UUID.randomUUID() + "@example.com";
        login(unknownEmail, "wrong-password").andExpect(status().isUnauthorized());
        assertTrue(users.findByEmailIgnoreCase(unknownEmail).isEmpty());

        String email = "oauth-lockout-" + UUID.randomUUID() + "@example.com";
        register(email);
        AppUser user = users.findByEmailIgnoreCase(email).orElseThrow();
        Instant lockedUntil = Instant.now().plus(Duration.ofMinutes(15));
        user.setFailedLoginAttempts(3);
        user.setLockedUntil(lockedUntil);
        users.saveAndFlush(user);

        AuthResponse oauthResponse = authService.oauthLogin(email, "Test User");
        assertNotNull(oauthResponse.token());
        AppUser unchanged = users.findByEmailIgnoreCase(email).orElseThrow();
        assertEquals(3, unchanged.getFailedLoginAttempts());
        assertTrue(unchanged.getLockedUntil().isAfter(Instant.now()));
    }

    private void register(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email
                                + "\",\"password\":\"password123\",\"displayName\":\"Test User\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        assertNotNull(body.get("token"));
    }

    private org.springframework.test.web.servlet.ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"));
    }
}
