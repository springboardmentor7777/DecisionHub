package com.decisionhub.controller;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.Report;
import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.repository.CommunityRepository;
import com.decisionhub.repository.ReportRepository;
import com.decisionhub.repository.RoleRepository;
import com.decisionhub.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:reportmydetails;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.open-in-view=false",
        "spring.flyway.enabled=false"
})
@DisplayName("GET /api/reports/my/details end-to-end integration tests")
class ReportMyDetailsIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ReportRepository reportRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    private User alice;
    private User bob;
    private User admin;
    private Community community;

    @BeforeEach
    void setUp() {
        reportRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        Role userRole = new Role();
        userRole.setRoleName("USER");
        userRole = roleRepository.save(userRole);

        Role adminRole = new Role();
        adminRole.setRoleName("ADMIN");
        adminRole = roleRepository.save(adminRole);

        alice = new User();
        alice.setFullName("Alice Reporter");
        alice.setEmail("alice@test.local");
        alice.setPasswordHash(passwordEncoder.encode("pw"));
        alice.setRole(userRole);
        alice.setCreatedAt(LocalDateTime.now());
        alice = userRepository.save(alice);

        bob = new User();
        bob.setFullName("Bob Other");
        bob.setEmail("bob@test.local");
        bob.setPasswordHash(passwordEncoder.encode("pw"));
        bob.setRole(userRole);
        bob.setCreatedAt(LocalDateTime.now());
        bob = userRepository.save(bob);

        admin = new User();
        admin.setFullName("Admin Reviewer");
        admin.setEmail("admin@test.local");
        admin.setPasswordHash(passwordEncoder.encode("pw"));
        admin.setRole(adminRole);
        admin.setCreatedAt(LocalDateTime.now());
        admin = userRepository.save(admin);

        community = new Community();
        community.setCommunityName("Test Community");
        community.setDescription("Desc");
        community.setCategory("Tech");
        community.setRequiresApproval(false);
        community.setCreatedBy(alice);
        community.setCreatedAt(LocalDateTime.now());
        community = communityRepository.save(community);
    }

    @Test
    @DisplayName("Returns only signed-in user's reports including null/non-null community & reviewer even with OSIV disabled")
    void getMyReportDetails_withOpenInViewFalse_returnsScopedReports() throws Exception {
        Report globalPending = new Report();
        globalPending.setReportedBy(alice);
        globalPending.setTargetType("DISCUSSION_COMMENT");
        globalPending.setTargetId(9L);
        globalPending.setReason("Off-topic");
        globalPending.setStatus("PENDING");
        globalPending.setCommunity(null);
        globalPending.setCreatedAt(LocalDateTime.of(2026, 12, 15, 21, 38));
        reportRepository.save(globalPending);

        Report commResolved = new Report();
        commResolved.setReportedBy(alice);
        commResolved.setTargetType("DECISION");
        commResolved.setTargetId(4L);
        commResolved.setReason("Spam");
        commResolved.setStatus("RESOLVED");
        commResolved.setCommunity(community);
        commResolved.setReviewedBy(admin);
        commResolved.setReviewedAt(LocalDateTime.of(2026, 12, 15, 22, 0));
        commResolved.setResolutionNote("Content hidden");
        commResolved.setCreatedAt(LocalDateTime.of(2026, 12, 15, 21, 30));
        reportRepository.save(commResolved);

        Report bobsReport = new Report();
        bobsReport.setReportedBy(bob);
        bobsReport.setTargetType("DISCUSSION");
        bobsReport.setTargetId(1L);
        bobsReport.setReason("Bob private report");
        bobsReport.setStatus("PENDING");
        bobsReport.setCreatedAt(LocalDateTime.of(2026, 12, 15, 21, 50));
        reportRepository.save(bobsReport);

        mockMvc.perform(get("/api/reports/my/details")
                        .with(user("alice@test.local").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].targetType").value("DISCUSSION_COMMENT"))
                .andExpect(jsonPath("$[0].targetId").value(9))
                .andExpect(jsonPath("$[0].status").value("PENDING"))
                .andExpect(jsonPath("$[0].communityId").isEmpty())
                .andExpect(jsonPath("$[0].reviewedByEmail").isEmpty())
                .andExpect(jsonPath("$[1].targetType").value("DECISION"))
                .andExpect(jsonPath("$[1].status").value("RESOLVED"))
                .andExpect(jsonPath("$[1].communityId").value(community.getCommunityId()))
                .andExpect(jsonPath("$[1].reviewedByEmail").value("admin@test.local"))
                .andExpect(jsonPath("$[1].resolutionNote").value("Content hidden"));

        mockMvc.perform(get("/api/reports/my/details")
                        .with(user("bob@test.local").roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].reason").value("Bob private report"));

        mockMvc.perform(get("/api/reports/nonexistent-route")
                        .with(user("alice@test.local").roles("USER")))
                .andExpect(status().isNotFound());
    }
}
