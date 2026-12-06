package com.decisionhub.service;

import com.decisionhub.entity.*;
import com.decisionhub.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:m3phase5;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false"
})
@DisplayName("Phase 5 Analytics Aggregation Integration Tests")
class AnalyticsPhase5IntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private NotificationDeliveryRepository notificationDeliveryRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private ReportRepository reportRepository;
    @Autowired private DiscussionCommentRepository discussionCommentRepository;
    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private CommentRepository commentRepository;
    @Autowired private VoteRepository voteRepository;
    @Autowired private OptionRepository optionRepository;
    @Autowired private DecisionRepository decisionRepository;
    @Autowired private CommunityMemberRepository memberRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private Role userRole;
    private Role adminRole;
    private User alice;
    private User bob;
    private User charlie;
    private User admin;

    @BeforeEach
    void setUp() {
        notificationDeliveryRepository.deleteAll();
        notificationRepository.deleteAll();
        reportRepository.deleteAll();
        discussionCommentRepository.deleteAll();
        discussionRepository.deleteAll();
        commentRepository.deleteAll();
        voteRepository.deleteAll();
        optionRepository.deleteAll();
        decisionRepository.deleteAll();
        memberRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        userRole = new Role();
        userRole.setRoleName("USER");
        userRole = roleRepository.save(userRole);

        adminRole = new Role();
        adminRole.setRoleName("ADMIN");
        adminRole = roleRepository.save(adminRole);
    }

    @Test
    @DisplayName("Empty dataset returns deterministic zeros for ADMIN analytics")
    void emptyDataset_returnsZeros() throws Exception {
        admin = saveUser("Admin", "admin@phase5.test", adminRole, LocalDateTime.now());

        mockMvc.perform(get("/api/admin/analytics")
                        .param("days", "7")
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(1))
                .andExpect(jsonPath("$.activeUsers").value(0))
                .andExpect(jsonPath("$.totalCommunities").value(0))
                .andExpect(jsonPath("$.totalDecisions").value(0))
                .andExpect(jsonPath("$.totalDiscussions").value(0))
                .andExpect(jsonPath("$.totalVotes").value(0))
                .andExpect(jsonPath("$.userRegistrationTrends.length()").value(7))
                .andExpect(jsonPath("$.engagementTrends.length()").value(7));
    }

    @Test
    @DisplayName("End-to-end platform, community, and discussion analytics calculations, date filters, hidden content & RBAC")
    void fullAnalyticsAndRbacMatrix() throws Exception {
        LocalDateTime todayNoon = LocalDate.now().atTime(12, 0);
        LocalDateTime tenDaysAgo = todayNoon.minusDays(10);

        alice = saveUser("Alice ModA", "alice@phase5.test", userRole, tenDaysAgo);
        bob = saveUser("Bob Member", "bob@phase5.test", userRole, todayNoon);
        charlie = saveUser("Charlie ModB", "charlie@phase5.test", userRole, todayNoon);
        admin = saveUser("Admin User", "admin@phase5.test", adminRole, tenDaysAgo);

        Community commA = saveCommunity("Alpha Guild", alice, false, tenDaysAgo);
        Community commB = saveCommunity("Private Beta", charlie, true, todayNoon);

        memberRepository.save(member(commA, alice, CommunityRole.MODERATOR, MembershipStatus.APPROVED, tenDaysAgo));
        memberRepository.save(member(commA, bob, CommunityRole.MEMBER, MembershipStatus.APPROVED, todayNoon));
        memberRepository.save(member(commA, charlie, CommunityRole.MEMBER, MembershipStatus.PENDING, todayNoon));
        memberRepository.save(member(commB, charlie, CommunityRole.MODERATOR, MembershipStatus.APPROVED, todayNoon));

        // Decisions in commA: 1 OPEN today, 1 hidden today
        Decision dOpen = saveDecision(commA, alice, "OPEN", false, todayNoon);
        saveDecision(commA, alice, "OPEN", true, todayNoon);

        Option opt1 = new Option();
        opt1.setDecision(dOpen);
        opt1.setOptionText("Yes");
        opt1.setCreatedAt(todayNoon);
        opt1 = optionRepository.save(opt1);

        // Vote by Bob today
        Vote v = new Vote();
        v.setDecision(dOpen);
        v.setOption(opt1);
        v.setUser(bob);
        v.setVotedAt(todayNoon);
        voteRepository.save(v);

        // Decision comment by Bob today
        Comment c = new Comment();
        c.setDecision(dOpen);
        c.setUser(bob);
        c.setCommentText("Agreed");
        c.setCreatedAt(todayNoon);
        commentRepository.save(c);

        // Discussions:
        // commA: 1 DISCUSSION (today), 1 SUGGESTION highlighted (10 days ago), 1 hidden (today)
        Discussion discA1 = saveDiscussion(commA, alice, DiscussionType.DISCUSSION, false, false, false, false, todayNoon);
        saveDiscussion(commA, bob, DiscussionType.SUGGESTION, true, true, true, false, tenDaysAgo);
        saveDiscussion(commA, bob, DiscussionType.DISCUSSION, false, false, false, true, todayNoon);
        // commB (private): 1 ADVICE (today)
        saveDiscussion(commB, charlie, DiscussionType.ADVICE, false, true, false, false, todayNoon);

        // Discussion comments on discA1: 1 visible today, 1 hidden today
        DiscussionComment dcVis = new DiscussionComment();
        dcVis.setDiscussion(discA1);
        dcVis.setUser(bob);
        dcVis.setCommentText("Helpful reply");
        dcVis.setSuggestion(true);
        dcVis.setCreatedAt(todayNoon);
        discussionCommentRepository.save(dcVis);

        DiscussionComment dcHidden = new DiscussionComment();
        dcHidden.setDiscussion(discA1);
        dcHidden.setUser(bob);
        dcHidden.setCommentText("Hidden spam");
        dcHidden.setHidden(true);
        dcHidden.setCreatedAt(todayNoon);
        discussionCommentRepository.save(dcHidden);

        // 1. Anonymous -> 401
        mockMvc.perform(get("/api/admin/analytics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/communities/" + commA.getCommunityId() + "/analytics"))
                .andExpect(status().isUnauthorized());

        // 2. Ordinary member (Bob) -> 403 on admin and community A moderator analytics, and 403 on private commB discussions
        mockMvc.perform(get("/api/admin/analytics")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/communities/" + commA.getCommunityId() + "/analytics")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/discussions/analytics")
                        .param("communityId", commB.getCommunityId().toString())
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // 3. Cross-community moderation isolation: Alice (mod A) cannot read commB analytics (403); Charlie (mod B) cannot read commA (403)
        mockMvc.perform(get("/api/communities/" + commB.getCommunityId() + "/analytics")
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/communities/" + commA.getCommunityId() + "/analytics")
                        .with(user(charlie.getEmail()).roles("USER")))
                .andExpect(status().isForbidden());

        // 4. Assigned moderator (Alice for commA) gets accurate non-hidden counts & date-range filtered engagement
        String todayStr = LocalDate.now().toString();
        mockMvc.perform(get("/api/communities/" + commA.getCommunityId() + "/analytics")
                        .param("startDate", todayStr)
                        .param("endDate", todayStr)
                        .with(user(alice.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberCount").value(2))
                .andExpect(jsonPath("$.pendingJoinRequests").value(1))
                .andExpect(jsonPath("$.decisionCount").value(1))
                .andExpect(jsonPath("$.discussionCount").value(2)) // excludes hidden discussion
                .andExpect(jsonPath("$.commentCount").value(2))    // 1 decision comment + 1 visible discussion comment
                .andExpect(jsonPath("$.voteCount").value(1))
                .andExpect(jsonPath("$.inRangeDiscussions").value(1)) // excludes 10-days-ago & hidden
                .andExpect(jsonPath("$.engagementTrends.length()").value(1));

        // 5. Discussion analytics for Bob (non-admin) excludes private commB & hidden records
        mockMvc.perform(get("/api/discussions/analytics")
                        .with(user(bob.getEmail()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDiscussions").value(2))
                .andExpect(jsonPath("$.countByType.DISCUSSION").value(1))
                .andExpect(jsonPath("$.countByType.SUGGESTION").value(1))
                .andExpect(jsonPath("$.countByType.ADVICE").value(0)) // commB private excluded
                .andExpect(jsonPath("$.totalReplies").value(1));

        // 6. ADMIN gets global platform analytics (including private commB visible discussions) + date-filtered active users
        mockMvc.perform(get("/api/admin/analytics")
                        .param("startDate", todayStr)
                        .param("endDate", todayStr)
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(4))
                .andExpect(jsonPath("$.activeUsers").value(3)) // alice, bob, and charlie created/voted/commented today
                .andExpect(jsonPath("$.totalCommunities").value(2))
                .andExpect(jsonPath("$.totalDecisions").value(1))
                .andExpect(jsonPath("$.totalDiscussions").value(3)) // 2 in commA + 1 in commB (excludes hidden)
                .andExpect(jsonPath("$.totalVotes").value(1))
                .andExpect(jsonPath("$.totalComments").value(2))
                .andExpect(jsonPath("$.inRangeRegistrations").value(2)) // bob & charlie registered today
                .andExpect(jsonPath("$.discussionAnalytics.countByType.ADVICE").value(1));

        mockMvc.perform(get("/api/admin/analytics/communities")
                        .param("page", "0")
                        .param("size", "10")
                        .with(user(admin.getEmail()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    private User saveUser(String name, String email, Role role, LocalDateTime createdAt) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode("Pass123!"));
        u.setRole(role);
        u.setCreatedAt(createdAt);
        return userRepository.save(u);
    }

    private Community saveCommunity(String name, User creator, boolean requiresApproval, LocalDateTime createdAt) {
        Community c = new Community();
        c.setCommunityName(name);
        c.setDescription("Desc");
        c.setCategory("General");
        c.setRequiresApproval(requiresApproval);
        c.setCreatedBy(creator);
        c.setCreatedAt(createdAt);
        return communityRepository.save(c);
    }

    private CommunityMember member(
            Community c, User u, CommunityRole role, MembershipStatus status, LocalDateTime joinedAt) {
        CommunityMember m = new CommunityMember(c, u, role, status);
        m.setJoinedAt(joinedAt);
        return m;
    }

    private Decision saveDecision(Community c, User u, String status, boolean hidden, LocalDateTime createdAt) {
        Decision d = new Decision();
        d.setCommunity(c);
        d.setCreatedBy(u);
        d.setTitle("Poll");
        d.setStatus(status);
        d.setHidden(hidden);
        d.setCreatedAt(createdAt);
        return decisionRepository.save(d);
    }

    private Discussion saveDiscussion(
            Community c,
            User u,
            DiscussionType type,
            boolean highlighted,
            boolean expertAdvice,
            boolean locked,
            boolean hidden,
            LocalDateTime createdAt) {
        Discussion d = new Discussion();
        d.setCommunity(c);
        d.setUser(u);
        d.setTitle("Topic");
        d.setBody("Content");
        d.setCategory("General");
        d.setDiscussionType(type);
        d.setHighlighted(highlighted);
        d.setExpertAdvice(expertAdvice);
        d.setLocked(locked);
        d.setHidden(hidden);
        d.setCreatedAt(createdAt);
        return discussionRepository.save(d);
    }
}
