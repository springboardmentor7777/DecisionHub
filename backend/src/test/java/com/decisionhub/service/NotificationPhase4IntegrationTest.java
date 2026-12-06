package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.Message;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:m3phase4;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "app.notifications.mail.enabled=true",
        "app.notifications.mail.from=no-reply@decisionhub.local",
        "app.notifications.fcm.enabled=true",
        "app.notifications.retry.max-attempts=2",
        "app.notifications.retry.backoff-ms=0"
})
@DisplayName("Phase 4 Email & FCM Notification Integration Tests")
class NotificationPhase4IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private NotificationDeliveryRepository notificationDeliveryRepository;
    @Autowired private UserDeviceTokenRepository deviceTokenRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private DiscussionCommentRepository discussionCommentRepository;
    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private CommunityMemberRepository communityMemberRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @MockitoBean private JavaMailSender mailSender;
    @MockitoBean private FirebaseMessaging firebaseMessaging;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private User alice; // community creator / moderator
    private User bob;   // member / discussion author / reporter

    @BeforeEach
    void setUp() throws Exception {
        reset(mailSender, firebaseMessaging);

        notificationDeliveryRepository.deleteAll();
        notificationRepository.deleteAll();
        deviceTokenRepository.deleteAll();
        reportRepository.deleteAll();
        discussionCommentRepository.deleteAll();
        discussionRepository.deleteAll();
        communityMemberRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();

        Role userRole = roleRepository.findByRoleName("USER").orElseGet(() -> {
            Role r = new Role();
            r.setRoleName("USER");
            return roleRepository.save(r);
        });

        alice = new User();
        alice.setFullName("Alice Mod");
        alice.setEmail("alice@phase4.test");
        alice.setPasswordHash(passwordEncoder.encode("Pass123!"));
        alice.setRole(userRole);
        alice.setCreatedAt(LocalDateTime.now());
        alice = userRepository.save(alice);

        bob = new User();
        bob.setFullName("Bob Member");
        bob.setEmail("bob@phase4.test");
        bob.setPasswordHash(passwordEncoder.encode("Pass123!"));
        bob.setRole(userRole);
        bob.setCreatedAt(LocalDateTime.now());
        bob = userRepository.save(bob);

        when(firebaseMessaging.send(any(Message.class))).thenReturn("projects/test/messages/ok");
    }

    @Test
    @DisplayName("Device tokens, event notifications (membership, replies, reports, locks) and async delivery work end-to-end")
    void endToEndNotificationLifecycle() throws Exception {
        // 1. Bob registers a device token; Alice cannot delete Bob's token
        MvcResult regRes = mockMvc.perform(post("/api/notifications/devices")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fcmToken", "bob-device-token-1234567890",
                                "platform", "WEB",
                                "deviceName", "Firefox"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.maskedToken").value("bob-...7890"))
                .andReturn();

        Long bobTokenId = objectMapper.readTree(regRes.getResponse().getContentAsString()).get("tokenId").asLong();

        mockMvc.perform(delete("/api/notifications/devices/" + bobTokenId)
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // 2. Alice creates a private community; Bob requests to join; Alice approves -> notifies Bob
        MvcResult commRes = mockMvc.perform(post("/api/communities")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "communityName", "Architecture Guild",
                                "description", "Design reviews",
                                "category", "Engineering",
                                "requiresApproval", true))))
                .andExpect(status().isCreated())
                .andReturn();
        Long communityId = objectMapper.readTree(commRes.getResponse().getContentAsString()).get("communityId").asLong();

        mockMvc.perform(post("/api/communities/" + communityId + "/join-requests")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/communities/" + communityId + "/members/" + bob.getUserId() + "/approve")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk());

        // 3. Bob creates a discussion; Alice replies -> notifies Bob; Alice locks -> notifies Bob
        MvcResult discRes = mockMvc.perform(post("/api/discussions")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "communityId", communityId,
                                "title", "Adopt Flyway V9",
                                "body", "Should we roll out device tokens?",
                                "category", "Architecture",
                                "discussionType", "SUGGESTION"))))
                .andExpect(status().isCreated())
                .andReturn();
        Long discussionId = objectMapper.readTree(discRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/discussions/" + discussionId + "/comments")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "commentText", "Looks solid with async retries.",
                                "suggestion", false,
                                "expertAdvice", true))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/discussions/" + discussionId + "/lock")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk());

        // 4. Bob reports Alice's discussion or his own -> notifies Alice; Alice reviews -> notifies Bob
        MvcResult repRes = mockMvc.perform(post("/api/reports")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "targetType", "DISCUSSION",
                                "targetId", discussionId,
                                "reason", "Needs moderation review"))))
                .andExpect(status().isCreated())
                .andReturn();
        Long reportId = objectMapper.readTree(repRes.getResponse().getContentAsString()).get("reportId").asLong();

        mockMvc.perform(patch("/api/moderator/reports/" + reportId)
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "REVIEWED",
                                "resolutionNote", "Checked by moderator"))))
                .andExpect(status().isOk());

        // Verify async email and FCM invocations fired at least once for Bob + Alice
        verify(mailSender, timeout(5000).atLeast(4)).send(any(SimpleMailMessage.class));
        verify(firebaseMessaging, timeout(5000).atLeast(3)).send(any(Message.class));

        // Verify notifications persisted in DB for Bob (approval, reply, lock, report moderation) and Alice (report created)
        List<Notification> bobNotifications = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(bob.getUserId());
        List<Long> bobNotificationIds = bobNotifications.stream().map(Notification::getNotificationId).toList();
        List<String> bobEventTypes = notificationDeliveryRepository.findByNotification_NotificationIdIn(bobNotificationIds)
                .stream().map(NotificationDelivery::getEventType).toList();
        assertTrue(bobEventTypes.contains("COMMUNITY_APPROVAL"));
        assertTrue(bobEventTypes.contains("DISCUSSION_COMMENT"));
        assertTrue(bobEventTypes.contains("DISCUSSION_LOCKED"));
        assertTrue(bobEventTypes.contains("REPORT_MODERATION"));

        List<Notification> aliceNotifications = notificationRepository.findByUser_UserIdOrderByCreatedAtDesc(alice.getUserId());
        List<Long> aliceNotificationIds = aliceNotifications.stream().map(Notification::getNotificationId).toList();
        assertTrue(notificationDeliveryRepository.findByNotification_NotificationIdIn(aliceNotificationIds)
                .stream().anyMatch(d -> "REPORT_CREATED".equals(d.getEventType())));

        // Verify GET /api/notifications + PATCH /api/notifications/read-all
        mockMvc.perform(get("/api/notifications")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));

        mockMvc.perform(patch("/api/notifications/read-all")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.updated").value(4));
    }

    @Test
    @DisplayName("Outbound Email and FCM failures never abort core API operations")
    void outboundFailure_neverBlocksCoreApi() throws Exception {
        doThrow(new MailSendException("SMTP unavailable")).when(mailSender).send(any(SimpleMailMessage.class));
        when(firebaseMessaging.send(any(Message.class))).thenThrow(new RuntimeException("FCM down"));

        mockMvc.perform(post("/api/notifications/devices")
                        .with(user(bob.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fcmToken", "failing-fcm-token-987654321",
                                "platform", "ANDROID"))))
                .andExpect(status().isCreated());

        MvcResult commRes = mockMvc.perform(post("/api/communities")
                        .with(user(alice.getEmail()).roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "communityName", "Resilient Guild",
                                "description", "Resilience test",
                                "requiresApproval", true))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode commNode = objectMapper.readTree(commRes.getResponse().getContentAsString());
        Long communityId = commNode.get("communityId").asLong();

        mockMvc.perform(post("/api/communities/" + communityId + "/join-requests")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isCreated());

        // Core approval API must succeed cleanly even when mail/FCM throw
        mockMvc.perform(patch("/api/communities/" + communityId + "/members/" + bob.getUserId() + "/approve")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"));

        verify(mailSender, timeout(5000).atLeastOnce()).send(any(SimpleMailMessage.class));
    }
}
