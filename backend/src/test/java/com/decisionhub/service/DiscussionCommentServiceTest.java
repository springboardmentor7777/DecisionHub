package com.decisionhub.service;

import com.decisionhub.dto.DiscussionCommentRequest;
import com.decisionhub.dto.DiscussionCommentResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionCommentRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionComment;
import com.decisionhub.entity.DiscussionCommentMention;
import com.decisionhub.entity.Role;
import com.decisionhub.entity.User;
import com.decisionhub.repository.DiscussionCommentMentionRepository;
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
    @Mock private DiscussionCommentMentionRepository mentionRepo;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private DiscussionCommentService service;

    private User alice;
    private User bob;
    private User charlie;
    private Community community;
    private Discussion discussion;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("alice@decisionhub.com", null, Collections.emptyList()));

        Role userRole = new Role();
        userRole.setRoleId(1L);
        userRole.setRoleName("USER");

        alice = new User();
        alice.setUserId(1L);
        alice.setFullName("Alice");
        alice.setEmail("alice@decisionhub.com");
        alice.setRole(userRole);

        bob = new User();
        bob.setUserId(2L);
        bob.setFullName("Bob");
        bob.setEmail("bob@decisionhub.com");
        bob.setRole(userRole);

        charlie = new User();
        charlie.setUserId(3L);
        charlie.setFullName("Charlie");
        charlie.setEmail("charlie@decisionhub.com");
        charlie.setRole(userRole);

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

    @Test
    @DisplayName("updateComment() lets author edit text, updates updatedAt, preserves flags & existing replies")
    void updateComment_authorSuccess_updatesTimestampAndPreservesMetadata() throws Exception {
        setDiscussionId(discussion, 1L);
        LocalDateTime created = LocalDateTime.of(2026, 12, 1, 10, 0);

        DiscussionComment root = new DiscussionComment();
        root.setCommentId(5L);
        root.setDiscussion(discussion);
        root.setUser(alice);
        root.setCommentText("Initial suggestion");
        root.setSuggestion(true);
        root.setExpertAdvice(true);
        root.setCreatedAt(created);

        DiscussionComment child = new DiscussionComment();
        child.setCommentId(6L);
        child.setDiscussion(discussion);
        child.setUser(bob);
        child.setParentComment(root);
        child.setCommentText("Child reply remains intact");
        child.setCreatedAt(created.plusMinutes(5));

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(commentRepo.findById(5L)).thenReturn(Optional.of(root));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mentionRepo.findWithUserByCommentIds(any())).thenReturn(List.of());
        when(commentRepo.findByDiscussion_IdAndIsHiddenFalseOrderByCreatedAtAsc(1L))
                .thenReturn(List.of(root, child));

        UpdateDiscussionCommentRequest req = new UpdateDiscussionCommentRequest();
        req.setCommentText("  Updated suggestion text  ");

        DiscussionCommentResponse updated = service.updateComment(1L, 5L, req);

        assertEquals("Updated suggestion text", updated.getCommentText());
        assertTrue(updated.isSuggestion());
        assertTrue(updated.isExpertAdvice());
        assertEquals(created, updated.getCreatedAt());
        assertNotNull(updated.getUpdatedAt());

        List<DiscussionCommentResponse> tree = service.getComments(1L, true);
        assertEquals(1, tree.size());
        assertEquals("Updated suggestion text", tree.get(0).getCommentText());
        assertEquals(1, tree.get(0).getReplies().size());
        assertEquals("Child reply remains intact", tree.get(0).getReplies().get(0).getCommentText());
    }

    @Test
    @DisplayName("updateComment() rejects editing a hidden comment")
    void updateComment_hiddenComment_throwsIllegalState() throws Exception {
        setDiscussionId(discussion, 1L);
        DiscussionComment comment = new DiscussionComment();
        comment.setCommentId(5L);
        comment.setDiscussion(discussion);
        comment.setUser(alice);
        comment.setHidden(true);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(commentRepo.findById(5L)).thenReturn(Optional.of(comment));

        UpdateDiscussionCommentRequest req = new UpdateDiscussionCommentRequest();
        req.setCommentText("Edit hidden");

        assertThrows(IllegalStateException.class, () -> service.updateComment(1L, 5L, req));
        verify(commentRepo, never()).save(any());
    }

    @Test
    @DisplayName("addComment() deduplicates valid mentions, persists them, notifies others once, skips self-mention")
    void addComment_mentionsPersistAndNotifyWithoutSelfOrDuplicates() throws Exception {
        setDiscussionId(discussion, 1L);
        discussion.setCommunity(null); // Platform discussion

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(userRepo.findAllById(any())).thenReturn(List.of(alice, bob, charlie));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> {
            DiscussionComment c = inv.getArgument(0);
            c.setCommentId(77L);
            return c;
        });
        when(commentRepo.countByDiscussion_IdAndIsHiddenFalse(1L)).thenReturn(1L);

        DiscussionCommentRequest req = new DiscussionCommentRequest();
        req.setCommentText("Looping in @Bob and @Charlie");
        req.setMentionedUserIds(List.of(1L, 2L, 2L, 3L)); // self (1) + duplicate (2) + 3

        DiscussionCommentResponse res = service.addComment(1L, req);

        assertEquals(3, res.getMentions().size());
        verify(mentionRepo, times(1)).saveAll(argThat(iterable -> {
            int count = 0;
            for (DiscussionCommentMention ignored : iterable) {
                count++;
            }
            return count == 3;
        }));
        verify(notificationService, never()).notifyUserSafe(
                eq(1L), anyString(), anyString(), anyString(), anyLong(), anyString());
        verify(notificationService, times(1)).notifyUserSafe(
                eq(2L), contains("mentioned you"), eq("COMMENT_MENTION"), eq("DISCUSSION_COMMENT"), eq(77L), anyString());
        verify(notificationService, times(1)).notifyUserSafe(
                eq(3L), contains("mentioned you"), eq("COMMENT_MENTION"), eq("DISCUSSION_COMMENT"), eq(77L), anyString());
    }

    @Test
    @DisplayName("addComment() rejects nonexistent user IDs and allows tagging any existing registered user")
    void addComment_invalidUserRejected_anyRegisteredUserAllowed() throws Exception {
        setDiscussionId(discussion, 1L);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(alice));
        when(userRepo.findAllById(any())).thenReturn(List.of(bob));

        // Missing user ID 999 -> rejected
        DiscussionCommentRequest missingReq = new DiscussionCommentRequest();
        missingReq.setCommentText("Hi @Unknown");
        missingReq.setMentionedUserIds(List.of(2L, 999L));
        assertThrows(IllegalArgumentException.class, () -> service.addComment(1L, missingReq));
        verify(commentRepo, never()).save(any());
        verify(mentionRepo, never()).saveAll(any());

        // Existing registered user outside community (charlie) -> allowed & notified
        when(userRepo.findAllById(any())).thenReturn(List.of(charlie));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> {
            DiscussionComment c = inv.getArgument(0);
            c.setCommentId(88L);
            return c;
        });
        when(commentRepo.countByDiscussion_IdAndIsHiddenFalse(1L)).thenReturn(1L);

        DiscussionCommentRequest externalUserReq = new DiscussionCommentRequest();
        externalUserReq.setCommentText("Hi @Charlie");
        externalUserReq.setMentionedUserIds(List.of(3L));
        DiscussionCommentResponse res = service.addComment(1L, externalUserReq);

        assertEquals(1, res.getMentions().size());
        assertEquals(3L, res.getMentions().get(0).getUserId());
        verify(notificationService, times(1)).notifyUserSafe(
                eq(3L), contains("mentioned you"), eq("COMMENT_MENTION"), eq("DISCUSSION_COMMENT"), eq(88L), anyString());
    }

    @Test
    @DisplayName("updateComment() removes stale mentions, keeps existing without re-notifying, and notifies only newly added")
    void updateComment_syncsMentionsAndNotifiesOnlyNewlyAdded() throws Exception {
        setDiscussionId(discussion, 1L);
        discussion.setCommunity(null);

        DiscussionComment comment = new DiscussionComment();
        comment.setCommentId(5L);
        comment.setDiscussion(discussion);
        comment.setUser(alice);
        comment.setCommentText("Initial");

        DiscussionCommentMention existingBob = new DiscussionCommentMention();
        existingBob.setMentionId(100L);
        existingBob.setComment(comment);
        existingBob.setMentionedUser(bob);

        DiscussionCommentMention staleSelf = new DiscussionCommentMention();
        staleSelf.setMentionId(101L);
        staleSelf.setComment(comment);
        staleSelf.setMentionedUser(alice);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(discussion));
        when(commentRepo.findById(5L)).thenReturn(Optional.of(comment));
        when(userRepo.findAllById(any())).thenReturn(List.of(bob, charlie));
        when(commentRepo.save(any(DiscussionComment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(mentionRepo.findByComment_CommentIdOrderByMentionIdAsc(5L))
                .thenReturn(List.of(existingBob, staleSelf));

        UpdateDiscussionCommentRequest req = new UpdateDiscussionCommentRequest();
        req.setCommentText("Now tagging @Bob and @Charlie");
        req.setMentionedUserIds(List.of(2L, 3L));

        DiscussionCommentResponse res = service.updateComment(1L, 5L, req);

        assertEquals(2, res.getMentions().size());
        verify(mentionRepo).deleteByComment_CommentIdAndMentionedUser_UserIdIn(eq(5L), argThat(set ->
                set.size() == 1 && set.contains(1L)));
        verify(mentionRepo).saveAll(argThat(iterable -> {
            int count = 0;
            for (DiscussionCommentMention m : iterable) {
                count++;
                assertEquals(3L, m.getMentionedUser().getUserId());
            }
            return count == 1;
        }));
        verify(notificationService, never()).notifyUserSafe(
                eq(2L), anyString(), eq("COMMENT_MENTION"), anyString(), anyLong(), anyString());
        verify(notificationService, times(1)).notifyUserSafe(
                eq(3L), contains("mentioned you"), eq("COMMENT_MENTION"), eq("DISCUSSION_COMMENT"), eq(5L), anyString());
    }
}
