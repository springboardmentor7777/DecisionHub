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
@DisplayName("Discussion & DiscussionComment repository slice tests")
class DiscussionRepositoryTest {

    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private DiscussionCommentRepository commentRepository;
    @Autowired private CommunityRepository communityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;

    private User author;
    private Community community;

    @BeforeEach
    void setUp() {
        commentRepository.deleteAll();
        discussionRepository.deleteAll();
        communityRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        Role role = new Role();
        role.setRoleName("USER");
        role = roleRepository.save(role);

        author = new User();
        author.setFullName("Alice");
        author.setEmail("alice@decisionhub.com");
        author.setPasswordHash("hash");
        author.setRole(role);
        author.setCreatedAt(LocalDateTime.now());
        author = userRepository.save(author);

        community = new Community();
        community.setCommunityName("Backend");
        community.setCreatedBy(author);
        community.setCreatedAt(LocalDateTime.now());
        community = communityRepository.save(community);
    }

    @Test
    @DisplayName("Persists discussions by community/type and threaded comments with hidden counts")
    void persistsDiscussionsAndThreadedComments() {
        Discussion d = new Discussion();
        d.setUser(author);
        d.setCommunity(community);
        d.setTitle("Thread Design");
        d.setBody("Compare schemas");
        d.setCategory("Tech");
        d.setDiscussionType(DiscussionType.SUGGESTION);
        d.setExpertAdvice(true);
        d = discussionRepository.save(d);

        DiscussionComment root = new DiscussionComment();
        root.setDiscussion(d);
        root.setUser(author);
        root.setCommentText("Root comment");
        root.setSuggestion(true);
        root = commentRepository.save(root);

        DiscussionComment child = new DiscussionComment();
        child.setDiscussion(d);
        child.setUser(author);
        child.setParentComment(root);
        child.setCommentText("Child reply");
        commentRepository.save(child);

        DiscussionComment hidden = new DiscussionComment();
        hidden.setDiscussion(d);
        hidden.setUser(author);
        hidden.setCommentText("Spam");
        hidden.setHidden(true);
        commentRepository.save(hidden);

        List<Discussion> byType = discussionRepository.findByDiscussionTypeOrderByCreatedAtDesc(DiscussionType.SUGGESTION);
        assertEquals(1, byType.size());
        assertEquals(community.getCommunityId(), byType.get(0).getCommunity().getCommunityId());

        assertEquals(2, commentRepository.countByDiscussion_IdAndIsHiddenFalse(d.getId()));
        assertEquals(2, commentRepository.findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(d.getId()).size());
    }
}
