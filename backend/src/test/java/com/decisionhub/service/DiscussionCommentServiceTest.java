package com.decisionhub.service;

import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.User;
import com.decisionhub.repository.DiscussionCommentRepository;
import com.decisionhub.repository.DiscussionRepository;
import com.decisionhub.repository.UserRepository;
import com.decisionhub.security.CommunitySecurity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("DiscussionCommentService unit tests")
class DiscussionCommentServiceTest {

    @Mock private DiscussionCommentRepository commentRepo;
    @Mock private DiscussionRepository discussionRepo;
    @Mock private UserRepository userRepo;
    @Mock private CommunitySecurity communitySecurity;

    @InjectMocks
    private DiscussionCommentService service;

    private User alice;
    private User bob;
    private Community community;
    private Discussion discussion;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("alice@decisionhub.com", null, Collections.emptyList()));

        alice = new User();
        alice.setUserId(1L);
        alice.setFullName("Alice");
        alice.setEmail("alice@decisionhub.com");

        bob = new User();
        bob.setUserId(2L);
        bob.setFullName("Bob");
        bob.setEmail("bob@decisionhub.com");

        community = new Community();
        community.setCommunityId(10L);

        discussion = new Discussion();
        discussion.setUser(alice);
        discussion.setCommunity(community);
        discussion.setTitle("Architecture");
        discussion.setBody("Body");
        discussion.setCategory("Tech");
        discussion.setReplies(0);
    }

    private void setDiscussionId(Discussion d, long id) throws Exception {
        var field = Discussion.class.getDeclaredField("id");
        field.setAccessible(true);
        field.set(d, id);
    }

    @Test
    @DisplayName("addComment() rejects new replies when discussion is locked")
    void addComment_lockedDiscussion_throwsIllegalState() {
        discussion.setLocked(true);
        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));

        DiscussionCommentRequest req = new DiscussionCommentRequest();
        req.setCommentText("Trying to reply");

        assertThrows(IllegalStateException.class, () -> service.addComment(1L, req));
        verify(commentRepo, never()).save(any());
    }

    @Test
    @DisplayName("addComment() rejects parent comment belonging to a different discussion")
    void addComment_crossDiscussionParent_throwsIllegalArgument() throws Exception {
        setDiscussionId(discussion, 1L);
        Discussion other = new Discussion();
        setDiscussionId(other, 2L);

        DiscussionComment wrongParent = new DiscussionComment();
        wrongParent.setCommentId(99L);
        wrongParent.setDiscussion(other);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(commentRepo.findById(99L)).thenReturn(Optional.of(wrongParent));

        DiscussionCommentRequest req = new DiscussionCommentRequest();
        req.setCommentText("Reply");
        req.setParentId(99L);

        assertThrows(IllegalArgumentException.class, () -> service.addComment(1L, req));
    }

    @Test
    @DisplayName("addComment() saves threaded suggestion reply and syncs discussion reply count")
    void addComment_validReply_syncsReplyCount() throws Exception {
        setDiscussionId(discussion, 1L);

        DiscussionComment parent = new DiscussionComment();
        parent.setCommentId(5L);
        parent.setDiscussion(discussion);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(commentRepo.findById(5L)).thenReturn(Optional.of(parent));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> {
            DiscussionComment c = inv.getArgument(0);
            c.setCommentId(6L);
            return c;
        });
        when(commentRepo.countByDiscussion_IdAndIsHiddenFalse(1L)).thenReturn(2L);

        DiscussionCommentRequest req = new DiscussionCommentRequest();
        req.setCommentText("Use PostgreSQL partial indexes");
        req.setParentId(5L);
        req.setSuggestion(true);

        DiscussionCommentResponse res = service.addComment(1L, req);

        assertEquals(6L, res.getCommentId());
        assertEquals(5L, res.getParentCommentId());
        assertTrue(res.isSuggestion());
        assertEquals(2, discussion.getReplies());
        verify(discussionRepo).save(discussion);
    }

    @Test
    @DisplayName("getComments(id, true) builds hierarchical threaded reply tree")
    void getComments_threaded_buildsNestedTree() throws Exception {
        setDiscussionId(discussion, 1L);

        DiscussionComment root = new DiscussionComment();
        root.setCommentId(1L);
        root.setDiscussion(discussion);
        root.setUser(alice);
        root.setCommentText("Root");
        root.setCreatedAt(LocalDateTime.now());

        DiscussionComment child = new DiscussionComment();
        child.setCommentId(2L);
        child.setDiscussion(discussion);
        child.setUser(bob);
        child.setParentComment(root);
        child.setCommentText("Child reply");
        child.setCreatedAt(LocalDateTime.now());

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(communitySecurity.isModeratorOrAdminForCommunity(any(), any())).thenReturn(false);
        when(commentRepo.findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(1L))
                .thenReturn(List.of(root, child));

        List<DiscussionCommentResponse> tree = service.getComments(1L, true);

        assertEquals(1, tree.size());
        assertEquals(1, tree.get(0).getReplies().size());
        assertEquals("Child reply", tree.get(0).getReplies().get(0).getCommentText());
    }

    @Test
    @DisplayName("updateComment() rejects edits by non-author or when locked, while highlightComment works for moderator even when locked")
    void updateAndHighlight_enforcesLockAndModerationScope() throws Exception {
        setDiscussionId(discussion, 1L);
        discussion.setLocked(true);

        DiscussionComment comment = new DiscussionComment();
        comment.setCommentId(5L);
        comment.setDiscussion(discussion);
        comment.setUser(bob);
        comment.setCommentText("Expert note");

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(commentRepo.findById(5L)).thenReturn(Optional.of(comment));

        UpdateDiscussionCommentRequest editReq = new UpdateDiscussionCommentRequest();
        editReq.setCommentText("Changed");
        assertThrows(AccessDeniedException.class, () -> service.updateComment(1L, 5L, editReq));

        comment.setUser(alice);
        assertThrows(IllegalStateException.class, () -> service.updateComment(1L, 5L, editReq));

        // Moderation highlight works even when discussion is locked
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> inv.getArgument(0));
        DiscussionCommentResponse highlighted = service.highlightComment(
                1L, 5L, new HighlightDiscussionRequest(true, true));
        assertTrue(highlighted.isHighlighted());
        assertTrue(highlighted.isExpertAdvice());
        verify(communitySecurity).requireModerationScope(community);
    }
}
