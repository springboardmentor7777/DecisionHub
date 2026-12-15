package com.decisionhub.repository;

import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.DiscussionCommentMention;
import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.TestPropertySource;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@TestPropertySource(properties = {
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false"
})
@DisplayName("DiscussionCommentMentionRepository slice tests")
class DiscussionCommentMentionRepositoryTest {

    @Autowired private DiscussionCommentMentionRepository mentionRepository;
    @Autowired private DiscussionCommentRepository commentRepository;
    @Autowired private DiscussionRepository discussionRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private TestEntityManager entityManager;

    private User author;
    private User expert;
    private DiscussionComment comment;

    @BeforeEach
    void setUp() {
        mentionRepository.deleteAll();
        commentRepository.deleteAll();
        discussionRepository.deleteAll();
        userRepository.deleteAll();
        roleRepository.deleteAll();

        Role role = new Role();
        role.setRoleName("USER");
        role = roleRepository.save(role);

        author = saveUser("Alice Author", "alice@decisionhub.com", role);
        expert = saveUser("Priya Expert", "priya@decisionhub.com", role);

        Discussion discussion = new Discussion();
        discussion.setUser(author);
        discussion.setTitle("Architecture Review");
        discussion.setBody("Body");
        discussion.setCategory("Tech");
        discussion = discussionRepository.save(discussion);

        comment = new DiscussionComment();
        comment.setDiscussion(discussion);
        comment.setUser(author);
        comment.setCommentText("Tagging @Priya Expert");
        comment = commentRepository.save(comment);
    }

    private User saveUser(String fullName, String email, Role role) {
        User u = new User();
        u.setFullName(fullName);
        u.setEmail(email);
        u.setPasswordHash("hash");
        u.setRole(role);
        u.setCreatedAt(LocalDateTime.now());
        return userRepository.save(u);
    }

    @Test
    @DisplayName("Unique constraint prevents duplicate (comment_id, mentioned_user_id) rows")
    void duplicateMention_throwsDataIntegrityViolationException() {
        DiscussionCommentMention m1 = new DiscussionCommentMention();
        m1.setComment(comment);
        m1.setMentionedUser(expert);
        mentionRepository.saveAndFlush(m1);

        DiscussionCommentMention m2 = new DiscussionCommentMention();
        m2.setComment(comment);
        m2.setMentionedUser(expert);

        assertThrows(DataIntegrityViolationException.class, () -> {
            mentionRepository.save(m2);
            mentionRepository.flush();
        });
    }

    @Test
    @DisplayName("findWithUserByCommentIds() batch-loads mentions and cascade delete leaves zero orphans")
    void batchLoadAndCascadeDelete() {
        DiscussionCommentMention m1 = new DiscussionCommentMention();
        m1.setComment(comment);
        m1.setMentionedUser(expert);
        mentionRepository.saveAndFlush(m1);

        List<DiscussionCommentMention> loaded = mentionRepository.findWithUserByCommentIds(
                List.of(comment.getCommentId()));
        assertEquals(1, loaded.size());
        assertEquals("Priya Expert", loaded.get(0).getMentionedUser().getFullName());

        entityManager.clear();
        DiscussionComment reloaded = commentRepository.findById(comment.getCommentId()).orElseThrow();
        commentRepository.delete(reloaded);
        commentRepository.flush();

        assertEquals(0, mentionRepository.count());
    }
}
