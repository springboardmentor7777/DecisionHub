package com.decisionhub.service;

import com.decisionhub.dto.DiscussionRequest;
import com.decisionhub.dto.DiscussionResponse;
import com.decisionhub.dto.HighlightDiscussionRequest;
import com.decisionhub.dto.UpdateDiscussionRequest;
import com.decisionhub.entity.Community;
import com.decisionhub.entity.Discussion;
import com.decisionhub.entity.DiscussionType;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.CommunityRepository;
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
@DisplayName("DiscussionService unit tests")
class DiscussionServiceTest {

    @Mock private DiscussionRepository discussionRepo;
    @Mock private UserRepository userRepo;
    @Mock private CommunityRepository communityRepo;
    @Mock private CommunitySecurity communitySecurity;

    @InjectMocks
    private DiscussionService discussionService;

    private User author;
    private Community community;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("alice@decisionhub.com", null, Collections.emptyList()));

        author = new User();
        author.setUserId(1L);
        author.setEmail("alice@decisionhub.com");

        community = new Community();
        community.setCommunityId(10L);
        community.setCommunityName("Architecture");
    }

    private Discussion baseDiscussion() {
        Discussion d = new Discussion();
        d.setTitle("Base Topic");
        d.setBody("Base Body");
        d.setCategory("Tech");
        d.setUser(author);
        d.setCommunity(community);
        d.setCreatedAt(LocalDateTime.now());
        return d;
    }

    @Test
    @DisplayName("create() normalizes tags, sets suggestion/advice type, and associates community")
    void create_withCommunityAndTags_persistsDiscussion() {
        DiscussionRequest req = new DiscussionRequest();
        req.setTitle("  Should we migrate?  ");
        req.setBody("  Let's evaluate tradeoffs. ");
        req.setCategory("Tech");
        req.setDiscussionType("SUGGESTION");
        req.setTags(List.of(" Architecture ", "JAVA", " ", "spring", "jpa", "security", "extra"));
        req.setCommunityId(10L);

        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(author));
        when(communityRepo.findById(10L)).thenReturn(Optional.of(community));
        when(discussionRepo.save(any(Discussion.class))).thenAnswer(inv -> inv.getArgument(0));

        DiscussionResponse resp = discussionService.create(req);

        assertEquals("Should we migrate?", resp.getTitle());
        assertEquals("SUGGESTION", resp.getDiscussionType());
        assertEquals(10L, resp.getCommunityId());
        assertEquals(5, resp.getTags().size());
        verify(communitySecurity).requireCommunityMemberAccess(community);
    }

    @Test
    @DisplayName("getAll() filters out hidden discussions for non-moderators")
    void getAll_excludesHiddenDiscussions() {
        Discussion visible = baseDiscussion();
        visible.setTitle("Visible");

        Discussion hidden = baseDiscussion();
        hidden.setTitle("Hidden");
        hidden.setHidden(true);

        when(discussionRepo.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(visible, hidden));
        when(communitySecurity.canAccessCommunityContent(any(), any())).thenReturn(true);
        when(communitySecurity.isModeratorOrAdminForCommunity(any(), any())).thenReturn(false);

        List<DiscussionResponse> list = discussionService.getAll(null);

        assertEquals(1, list.size());
        assertEquals("Visible", list.get(0).getTitle());
    }

    @Test
    @DisplayName("getById() throws ResourceNotFoundException when hidden from ordinary user")
    void getById_hidden_throwsNotFound() {
        Discussion hidden = baseDiscussion();
        hidden.setHidden(true);

        when(discussionRepo.findById(5L)).thenReturn(Optional.of(hidden));
        when(communitySecurity.isModeratorOrAdminForCommunity(any(), any())).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> discussionService.getById(5L));
    }

    @Test
    @DisplayName("update() blocks edits when discussion is locked and allows author when unlocked")
    void update_enforcesLockAndOwnership() {
        Discussion locked = baseDiscussion();
        locked.setLocked(true);

        when(discussionRepo.findById(1L)).thenReturn(Optional.of(locked));
        when(communitySecurity.isModeratorOrAdminForCommunity(any(), any())).thenReturn(false);

        UpdateDiscussionRequest req = new UpdateDiscussionRequest();
        req.setTitle("Edited");

        assertThrows(IllegalStateException.class, () -> discussionService.update(1L, req));

        locked.setLocked(false);
        when(discussionRepo.save(any(Discussion.class))).thenAnswer(inv -> inv.getArgument(0));
        DiscussionResponse updated = discussionService.update(1L, req);
        assertEquals("Edited", updated.getTitle());
    }

    @Test
    @DisplayName("lock(), unlock(), and highlight() enforce moderation scope")
    void lockUnlockAndHighlight_enforceModerationScope() {
        Discussion d = baseDiscussion();
        when(discussionRepo.findById(1L)).thenReturn(Optional.of(d));
        when(userRepo.findByEmail("alice@decisionhub.com")).thenReturn(Optional.of(author));
        when(discussionRepo.save(any(Discussion.class))).thenAnswer(inv -> inv.getArgument(0));

        DiscussionResponse locked = discussionService.lock(1L);
        assertTrue(locked.isLocked());
        assertEquals("alice@decisionhub.com", locked.getLockedByEmail());

        DiscussionResponse highlighted = discussionService.highlight(
                1L, new HighlightDiscussionRequest(true, true));
        assertTrue(highlighted.isHighlighted());
        assertTrue(highlighted.isExpertAdvice());

        DiscussionResponse unlocked = discussionService.unlock(1L);
        assertFalse(unlocked.isLocked());
        assertNull(unlocked.getLockedByEmail());

        doThrow(new AccessDeniedException("Forbidden"))
                .when(communitySecurity).requireModerationScope(community);
        assertThrows(AccessDeniedException.class, () -> discussionService.lock(1L));
    }
}
