package com.decisionhub.repository;

import com.decisionhub.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.TestPropertySource;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@TestPropertySource(properties = {
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false"
})
@DisplayName("Analytics JPA aggregation repository tests")
class AnalyticsRepositoryTest {

    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private CommunityMemberRepository communityMemberRepository;
    @Autowired private DecisionRepository decisionRepository;
    @Autowired private OptionRepository optionRepository;
    @Autowired private VoteRepository voteRepository;
    @Autowired private CommentRepository commentRepository;
    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private DiscussionCommentRepository discussionCommentRepository;
    @Autowired private ReportRepository reportRepository;

    private Role userRole;
    private User alice;
    private User bob;
    private Community commA;
    private Community commB;
    private LocalDateTime baseTime;

    @BeforeEach
    void setUp() {
        baseTime = LocalDateTime.now().withHour(12).withMinute(0).withSecond(0).withNano(0);

        userRole = new Role();
        userRole.setRoleName("USER");
        userRole = roleRepository.save(userRole);

        alice = saveUser("Alice", "alice@repo.test", baseTime.minusDays(2));
        bob = saveUser("Bob", "bob@repo.test", baseTime);

        commA = saveCommunity("Community A", alice, false);
        commB = saveCommunity("Community B", bob, true);
    }

    @Test
    @DisplayName("Empty metrics return zero safely without nulls breaking callers")
    void emptyQueries_returnZeroSafely() {
        LocalDateTime start = baseTime.minusDays(7);
        LocalDateTime end = baseTime.plusDays(1);

        assertEquals(0L, userRepository.countActiveUsersBetween(start, end));
        assertEquals(0L, decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalse(commA.getCommunityId()));
        assertEquals(0L, voteRepository.countByCommunityId(commA.getCommunityId()));
        assertEquals(0L, discussionCommentRepository.countVisibleByCommunityId(commA.getCommunityId()));

        Object[] summary = discussionRepository.summarizeCommunityVisible(commA.getCommunityId());
        Object[] row = (summary.length == 1 && summary[0] instanceof Object[] nested) ? nested : summary;
        assertEquals(0L, ((Number) row[0]).longValue());
        assertNull(row[1]);
    }

    @Test
    @DisplayName("Aggregation queries count active users, daily trends, types and exclude hidden records")
    void fullAggregationQueries_accurateCountsAndHiddenFiltered() {
        // Membership in commA: 1 approved, 1 pending
        addMembership(commA, alice, CommunityRole.MODERATOR, MembershipStatus.APPROVED);
        addMembership(commA, bob, CommunityRole.MEMBER, MembershipStatus.PENDING);

        // Decisions: 1 visible OPEN in commA, 1 hidden in commA
        Decision openDec = saveDecision(commA, alice, "OPEN", false, baseTime);
        saveDecision(commA, alice, "OPEN", true, baseTime);
        Option opt = new Option();
        opt.setDecision(openDec);
        opt.setOptionText("Option 1");
        opt.setCreatedAt(baseTime);
        opt = optionRepository.save(opt);

        // Vote by Bob on visible decision in commA
        Vote v = new Vote();
        v.setDecision(openDec);
        v.setOption(opt);
        v.setUser(bob);
        v.setVotedAt(baseTime);
        voteRepository.save(v);

        // Decision comments: 1 visible, 1 hidden
        Comment visibleDc = new Comment();
        visibleDc.setDecision(openDec);
        visibleDc.setUser(alice);
        visibleDc.setCommentText("Visible comment");
        visibleDc.setCreatedAt(baseTime);
        visibleDc.setHidden(false);
        commentRepository.save(visibleDc);

        Comment hiddenDc = new Comment();
        hiddenDc.setDecision(openDec);
        hiddenDc.setUser(bob);
        hiddenDc.setCommentText("Hidden comment");
        hiddenDc.setCreatedAt(baseTime);
        hiddenDc.setHidden(true);
        commentRepository.save(hiddenDc);

        // Discussions: 1 SUGGESTION (highlighted, locked) in commA, 1 ADVICE in commB, 1 hidden in commA
        Discussion d1 = saveDiscussion(commA, alice, DiscussionType.SUGGESTION, true, false, true, false, baseTime);
        saveDiscussion(commA, alice, DiscussionType.DISCUSSION, false, false, false, true, baseTime);
        saveDiscussion(commB, bob, DiscussionType.ADVICE, false, true, false, false, baseTime);

        // Discussion comments: 1 visible suggestion+expert on d1, 1 hidden on d1
        DiscussionComment dc1 = new DiscussionComment();
        dc1.setDiscussion(d1);
        dc1.setUser(bob);
        dc1.setCommentText("Expert suggestion");
        dc1.setSuggestion(true);
        dc1.setExpertAdvice(true);
        dc1.setHighlighted(true);
        dc1.setCreatedAt(baseTime);
        discussionCommentRepository.save(dc1);

        DiscussionComment dcHidden = new DiscussionComment();
        dcHidden.setDiscussion(d1);
        dcHidden.setUser(bob);
        dcHidden.setCommentText("Hidden reply");
        dcHidden.setHidden(true);
        dcHidden.setCreatedAt(baseTime);
        discussionCommentRepository.save(dcHidden);

        // Report pending on commA
        Report r = new Report();
        r.setCommunity(commA);
        r.setReportedBy(bob);
        r.setTargetType("DISCUSSION");
        r.setTargetId(d1.getId());
        r.setReason("Spam");
        r.setStatus("PENDING");
        r.setCreatedAt(baseTime);
        reportRepository.save(r);

        LocalDateTime start = baseTime.minusDays(3);
        LocalDateTime end = baseTime.plusDays(1);

        assertEquals(2L, userRepository.countActiveUsersBetween(start, end));
        assertFalse(userRepository.countDailyRegistrations(start, end).isEmpty());
        assertFalse(userRepository.countUsersGroupedByRole().isEmpty());

        assertEquals(1L, decisionRepository.countByCommunity_CommunityIdAndIsHiddenFalse(commA.getCommunityId()));
        assertEquals(1L, voteRepository.countByCommunityId(commA.getCommunityId()));
        assertEquals(1L, commentRepository.countVisibleByCommunityId(commA.getCommunityId()));
        assertEquals(1L, discussionCommentRepository.countVisibleByCommunityId(commA.getCommunityId()));
        assertEquals(1L, reportRepository.countByCommunity_CommunityIdAndStatusIgnoreCase(commA.getCommunityId(), "PENDING"));

        List<Object[]> commTypes = discussionRepository.countCommunityVisibleByType(commA.getCommunityId());
        assertEquals(1, commTypes.size());
        assertEquals(DiscussionType.SUGGESTION, commTypes.get(0)[0]);
        assertEquals(1L, commTypes.get(0)[1]);

        List<Object[]> accessibleTypes = discussionRepository.countAccessibleVisibleByType(List.of(commA.getCommunityId()));
        assertEquals(1, accessibleTypes.size());
    }

    private User saveUser(String name, String email, LocalDateTime createdAt) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash("hash");
        u.setRole(userRole);
        u.setCreatedAt(createdAt);
        return userRepository.save(u);
    }

    private Community saveCommunity(String name, User creator, boolean requiresApproval) {
        Community c = new Community();
        c.setCommunityName(name);
        c.setDescription("Desc");
        c.setCategory("General");
        c.setRequiresApproval(requiresApproval);
        c.setCreatedBy(creator);
        c.setCreatedAt(baseTime);
        return communityRepository.save(c);
    }

    private void addMembership(Community c, User u, CommunityRole role, MembershipStatus status) {
        CommunityMember m = new CommunityMember(c, u, role, status);
        m.setJoinedAt(baseTime);
        communityMemberRepository.save(m);
    }

    private Decision saveDecision(Community c, User u, String status, boolean hidden, LocalDateTime createdAt) {
        Decision d = new Decision();
        d.setCommunity(c);
        d.setCreatedBy(u);
        d.setTitle("Decision");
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
        d.setTitle("Discussion");
        d.setBody("Body");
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
