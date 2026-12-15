package com.decisionhub.service;

import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import java.util.List;
import java.util.Map;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:m3phase3;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false"
})
@DisplayName("Phase 3 Discussions, Threaded Replies, Advice & Locking Integration Tests")
class DiscussionPhase3IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private DiscussionCommentMentionRepository mentionRepository;
    @Autowired private DiscussionCommentRepository commentRepository;
    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private NotificationDeliveryRepository notificationDeliveryRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private CommunityMemberRepository memberRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User alice; // Community A creator/moderator
    private User bob;   // Approved member in Community A
    private User charlie; // Creator/moderator of Community B (cross-community)
    private User outsider; // Non-member USER
    private User admin;    // Global ADMIN

    @BeforeEach
    void setUp() {
        notificationDeliveryRepository.deleteAll();
        notificationRepository.deleteAll();
        mentionRepository.deleteAll();
        commentRepository.deleteAll();
        reportRepository.deleteAll();
        discussionRepository.deleteAll();
        memberRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        Role userRole = new Role();
        userRole.setRoleName("USER");
        userRole = roleRepository.save(userRole);

        Role adminRole = new Role();
        adminRole.setRoleName("ADMIN");
        adminRole = roleRepository.save(adminRole);

        alice = saveUser("Alice", "alice@decisionhub.com", userRole);
        bob = saveUser("Bob", "bob@decisionhub.com", userRole);
        charlie = saveUser("Charlie", "charlie@decisionhub.com", userRole);
        outsider = saveUser("Outsider", "outsider@decisionhub.com", userRole);
        admin = saveUser("Admin", "admin@decisionhub.com", adminRole);
    }

    private User saveUser(String name, String email, Role role) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Pass123!"));
        u.setRole(role);
        u.setCreatedAt(LocalDateTime.now());
        return userRepository.save(u);
    }

    private long createCommunity(User creator, String name, boolean requiresApproval) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/communities")
                        .with(user(creator.getEmail()).roles(creator.getRole().getRoleName()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "communityName", name,
                                "description", "Desc",
                                "category", "Tech",
                                "requiresApproval", requiresApproval))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("communityId").asLong();
    }

    @Test
    @DisplayName("End-to-end: private community access, threaded replies, advice highlighting, locking, cross-mod 403, ADMIN global")
    void fullDiscussionAndThreadWorkflow() throws Exception {
        long commA = createCommunity(alice, "Private A", true);
        createCommunity(charlie, "Community B", false);

        // Bob requests & Alice approves Bob in Private A
        mockMvc.perform(post("/api/communities/" + commA + "/join-requests")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isCreated());
        mockMvc.perform(patch("/api/communities/" + commA + "/members/" + bob.getUserId() + "/approve")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk());

        // Outsider cannot post a discussion in Private A -> 403
        String discPayload = objectMapper.writeValueAsString(Map.of(
                "title", "Database Partitioning",
                "body", "Should we shard?",
                "category", "Tech",
                "discussionType", "SUGGESTION",
                "tags", List.of("postgres", "scaling"),
                "communityId", commA));
        mockMvc.perform(post("/api/discussions")
                        .with(user(outsider.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(discPayload))
                .andExpect(status().isForbidden());

        // Approved member Bob creates suggestion discussion -> 201
        MvcResult created = mockMvc.perform(post("/api/discussions")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(discPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.discussionType").value("SUGGESTION"))
                .andReturn();
        long discId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Outsider cannot read Private A discussion -> 403
        mockMvc.perform(get("/api/discussions/" + discId)
                        .with(user(outsider.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // Bob posts root comment, Alice posts threaded child advice reply
        MvcResult rootRes = mockMvc.perform(post("/api/discussions/" + discId + "/comments")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Consider partitioning first\",\"suggestion\":true}"))
                .andExpect(status().isCreated())
                .andReturn();
        long rootId = objectMapper.readTree(rootRes.getResponse().getContentAsString()).get("commentId").asLong();

        MvcResult childRes = mockMvc.perform(post("/api/discussions/" + discId + "/comments")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Range partitioning on created_at is ideal\",\"parentId\":" + rootId + ",\"expertAdvice\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.parentCommentId").value(rootId))
                .andReturn();
        long childId = objectMapper.readTree(childRes.getResponse().getContentAsString()).get("commentId").asLong();

        // Threaded tree endpoint returns nested child inside root.replies
        mockMvc.perform(get("/api/discussions/" + discId + "/comments?threaded=true")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].replies.length()").value(1));

        // Normal USER Bob and cross-community mod Charlie cannot highlight or lock -> 403
        mockMvc.perform(patch("/api/discussions/" + discId + "/comments/" + childId + "/highlight")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/discussions/" + discId + "/lock")
                        .with(user(charlie.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // Community A moderator Alice highlights child advice & locks discussion
        mockMvc.perform(patch("/api/discussions/" + discId + "/comments/" + childId + "/highlight")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"highlighted\":true,\"expertAdvice\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.highlighted").value(true))
                .andExpect(jsonPath("$.expertAdvice").value(true));

        mockMvc.perform(patch("/api/discussions/" + discId + "/lock")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(true));

        // Locked discussion blocks new replies & author edits -> 409
        mockMvc.perform(post("/api/discussions/" + discId + "/comments")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"After lock\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/discussions/" + discId)
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Changed after lock\"}"))
                .andExpect(status().isConflict());

        // Moderation highlight on discussion still works while locked; ADMIN can unlock globally
        mockMvc.perform(patch("/api/discussions/" + discId + "/highlight")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.highlighted").value(true));

        mockMvc.perform(patch("/api/discussions/" + discId + "/unlock")
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false));

        // Report and hide a discussion comment -> replies decrements to 1
        MvcResult repRes = mockMvc.perform(post("/api/reports")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetType\":\"DISCUSSION_COMMENT\",\"targetId\":" + rootId + ",\"reason\":\"Off-topic\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.communityId").value(commA))
                .andReturn();
        long reportId = objectMapper.readTree(repRes.getResponse().getContentAsString()).get("reportId").asLong();

        mockMvc.perform(patch("/api/moderator/reports/" + reportId)
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"resolutionNote\":\"Hidden\",\"hideTarget\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        MvcResult afterHide = mockMvc.perform(get("/api/discussions/" + discId)
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode afterNode = objectMapper.readTree(afterHide.getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertEquals(1, afterNode.get("replies").asInt());
    }

    @Test
    @DisplayName("End-to-end: user mention search, comment edit, mention persistence/update, cross-community block & mention notifications")
    void editCommentAndMentionsWorkflow() throws Exception {
        long commA = createCommunity(alice, "Private A", true);
        createCommunity(charlie, "Community B", false);

        // Bob joins Private A and is approved
        mockMvc.perform(post("/api/communities/" + commA + "/join-requests")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isCreated());
        mockMvc.perform(patch("/api/communities/" + commA + "/members/" + bob.getUserId() + "/approve")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk());

        // Alice creates a discussion in Private A
        MvcResult discRes = mockMvc.perform(post("/api/discussions")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Mention Flow",
                                "body", "Need feedback",
                                "category", "Tech",
                                "communityId", commA))))
                .andExpect(status().isCreated())
                .andReturn();
        long discId = objectMapper.readTree(discRes.getResponse().getContentAsString()).get("id").asLong();

        // User search returns registered users matching query (both Bob and cross-community Charlie), rejects outsider 403
        mockMvc.perform(get("/api/users/search")
                        .param("q", "b")
                        .param("discussionId", String.valueOf(discId))
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].fullName").value("Bob"));

        mockMvc.perform(get("/api/users/search")
                        .param("q", "Charlie")
                        .param("discussionId", String.valueOf(discId))
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].userId").value(charlie.getUserId()))
                .andExpect(jsonPath("$[0].fullName").value("Charlie"))
                .andExpect(jsonPath("$[0].email").doesNotExist());

        mockMvc.perform(get("/api/users/search")
                        .param("q", "Bob")
                        .param("discussionId", String.valueOf(discId))
                        .with(user(outsider.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // Tagging any registered user (including Charlie) succeeds and creates COMMENT_MENTION notification
        MvcResult charlieCommentRes = mockMvc.perform(post("/api/discussions/" + discId + "/comments")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "commentText", "Hi @Charlie",
                                "mentionedUserIds", List.of(charlie.getUserId())))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mentions.length()").value(1))
                .andExpect(jsonPath("$.mentions[0].userId").value(charlie.getUserId()))
                .andReturn();
        long charlieCommentId = objectMapper.readTree(charlieCommentRes.getResponse().getContentAsString()).get("commentId").asLong();

        long charlieMentionCount = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(charlie.getUserId())
                .stream().filter(n -> n.getMessage().contains("mentioned you")).count();
        org.junit.jupiter.api.Assertions.assertEquals(1, charlieMentionCount);

        // Alice tags Bob and self-tags Alice -> Bob notified, Alice NOT self-notified
        MvcResult commentRes = mockMvc.perform(post("/api/discussions/" + discId + "/comments")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "commentText", "Asking @Bob",
                                "suggestion", true,
                                "mentionedUserIds", List.of(alice.getUserId(), bob.getUserId())))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mentions.length()").value(2))
                .andReturn();
        long commentId = objectMapper.readTree(commentRes.getResponse().getContentAsString()).get("commentId").asLong();

        long bobNotifBefore = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(bob.getUserId()).size();
        long bobMentionBefore = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(bob.getUserId())
                .stream().filter(n -> n.getMessage().contains("mentioned you")).count();
        long aliceMentionBefore = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(alice.getUserId())
                .stream().filter(n -> n.getMessage().contains("mentioned you")).count();
        org.junit.jupiter.api.Assertions.assertEquals(1, bobMentionBefore);
        org.junit.jupiter.api.Assertions.assertEquals(0, aliceMentionBefore);

        // Non-owner Bob cannot edit Alice's comment -> 403
        mockMvc.perform(put("/api/discussions/" + discId + "/comments/" + commentId)
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"commentText\":\"Hijacked\"}"))
                .andExpect(status().isForbidden());

        // Owner Alice edits comment keeping Bob and adding Admin -> Bob NOT re-notified, Admin newly notified
        mockMvc.perform(put("/api/discussions/" + discId + "/comments/" + commentId)
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "commentText", "Updated: asking @Bob and @Admin",
                                "mentionedUserIds", List.of(bob.getUserId(), admin.getUserId())))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.commentText").value("Updated: asking @Bob and @Admin"))
                .andExpect(jsonPath("$.updatedAt").isNotEmpty())
                .andExpect(jsonPath("$.mentions.length()").value(2));

        long bobNotifAfter = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(bob.getUserId()).size();
        long adminMentionAfter = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(admin.getUserId())
                .stream().filter(n -> n.getMessage().contains("mentioned you")).count();
        org.junit.jupiter.api.Assertions.assertEquals(bobNotifBefore, bobNotifAfter);
        org.junit.jupiter.api.Assertions.assertEquals(1, adminMentionAfter);

        // Fetch comments returns persisted updated text and mentions
        mockMvc.perform(get("/api/discussions/" + discId + "/comments?threaded=true")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].commentText").value("Hi @Charlie"))
                .andExpect(jsonPath("$[0].mentions.length()").value(1))
                .andExpect(jsonPath("$[1].commentText").value("Updated: asking @Bob and @Admin"))
                .andExpect(jsonPath("$[1].mentions.length()").value(2));

        // Deleting comments cascades mention cleanup
        mockMvc.perform(delete("/api/discussions/" + discId + "/comments/" + commentId)
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(1, mentionRepository.count());

        mockMvc.perform(delete("/api/discussions/" + discId + "/comments/" + charlieCommentId)
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(0, mentionRepository.count());
    }
}
