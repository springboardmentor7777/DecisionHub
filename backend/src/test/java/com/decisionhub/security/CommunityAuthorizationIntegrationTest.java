package com.decisionhub.security;

import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommunityMemberRepository;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.NotificationDeliveryRepository;
import com.decisionhub.repository.NotificationRepository;
import com.decisionhub.repository.RoleRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.Map;
import com.fasterxml.jackson.databind.ObjectMapper;

import static org.hamcrest.Matchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:m3phase1;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false"
})
@DisplayName("Phase 1 Community Moderation & Exception Handling Integration Tests")
class CommunityAuthorizationIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private CommunityMemberRepository communityMemberRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private NotificationDeliveryRepository notificationDeliveryRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User alice;
    private User bob;
    private User charlie;
    private User admin;

    @BeforeEach
    void setUp() {
        notificationDeliveryRepository.deleteAll();
        notificationRepository.deleteAll();
        communityMemberRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        Role userRole = new Role();
        userRole.setRoleName("USER");
        userRole = roleRepository.save(userRole);

        Role adminRole = new Role();
        adminRole.setRoleName("ADMIN");
        adminRole = roleRepository.save(adminRole);

        alice = saveUser("Alice Creator", "alice@decisionhub.com", userRole);
        bob = saveUser("Bob Member", "bob@decisionhub.com", userRole);
        charlie = saveUser("Charlie OtherMod", "charlie@decisionhub.com", userRole);
        admin = saveUser("Global Admin", "admin@decisionhub.com", adminRole);
    }

    private User saveUser(String name, String email, Role role) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Password123!"));
        u.setRole(role);
        u.setCreatedAt(LocalDateTime.of(2026, 12, 1, 10, 0));
        return userRepository.save(u);
    }

    private long createCommunity(User creator, String name, boolean requiresApproval) throws Exception {
        String payload = objectMapper.writeValueAsString(Map.of(
                "communityName", name,
                "description", "Description",
                "category", "Technology",
                "requiresApproval", requiresApproval));

        MvcResult result = mockMvc.perform(post("/api/communities")
                        .with(user(creator.getEmail()).roles(creator.getRole().getRoleName()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("communityId").asLong();
    }

    @Test
    @DisplayName("Full lifecycle: creator auto-moderator, approval/rejection, removal, cross-community 403, ADMIN global access")
    void fullModerationAndMembershipLifecycle() throws Exception {
        long communityA = createCommunity(alice, "Private Community A", true);
        long communityB = createCommunity(charlie, "Community B", false);

        // 1. Creator Alice is automatically an APPROVED MODERATOR without gaining global ROLE_MODERATOR
        mockMvc.perform(get("/api/communities/" + communityA + "/moderators")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value(alice.getEmail()))
                .andExpect(jsonPath("$[0].role").value("MODERATOR"))
                .andExpect(jsonPath("$[0].status").value("APPROVED"));

        // 2. Unauthenticated access -> 401
        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/approve"))
                .andExpect(status().isUnauthorized());

        // 3. Bob requests to join private community A -> PENDING
        mockMvc.perform(post("/api/communities/" + communityA + "/join-requests")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.role").value("MEMBER"));

        // 4. Ordinary USER (Bob) cannot view PENDING requests or approve members -> 403
        mockMvc.perform(get("/api/communities/" + communityA + "/members?status=PENDING")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/approve")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // 5. Moderator of Community B (Charlie) cannot moderate Community A -> 403
        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/approve")
                        .with(user(charlie.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // 6. Community A Moderator (Alice) views PENDING and rejects Bob
        mockMvc.perform(get("/api/communities/" + communityA + "/members?status=PENDING")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/reject")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));

        // 7. Bob re-requests and Alice approves Bob
        mockMvc.perform(post("/api/communities/" + communityA + "/members/me")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"));

        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/approve")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        // 8. ADMIN has global authority to assign moderator role on any community & remove members
        mockMvc.perform(patch("/api/communities/" + communityA + "/members/" + bob.getUserId() + "/role")
                        .with(user(admin.getEmail()).roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"MODERATOR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MODERATOR"));

        mockMvc.perform(delete("/api/communities/" + communityA + "/members/" + bob.getUserId())
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVED"))
                .andExpect(jsonPath("$.role").value("MEMBER"));

        // 9. Missing community returns 404, invalid role returns 400
        mockMvc.perform(get("/api/communities/999999")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/communities/" + communityB + "/members/" + bob.getUserId() + "/role")
                        .with(user(admin.getEmail()).roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"SUPERUSER\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("GET /api/admin/users includes createdAt for ADMIN and returns 403 for USER")
    void adminUsers_returnsCreatedAtAndEnforcesAdminRole() throws Exception {
        mockMvc.perform(get("/api/admin/users")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/users")
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].createdAt").value(startsWith("2026-12-01T10:00")));
    }
}
