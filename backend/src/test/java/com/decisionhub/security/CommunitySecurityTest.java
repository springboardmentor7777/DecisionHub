package com.decisionhub.security;

import com.decisionhub.entity.Community;
import com.decisionhub.entity.CommunityRole;
import com.decisionhub.entity.MembershipStatus;
import com.decisionhub.entity.User;
import com.decisionhub.exception.ResourceNotFoundException;
import com.decisionhub.repository.CommunityMemberRepository;
import com.decisionhub.repository.CommunityRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("CommunitySecurity unit tests")
class CommunitySecurityTest {

    @Mock private CommunityRepository communityRepository;
    @Mock private CommunityMemberRepository communityMemberRepository;

    @InjectMocks
    private CommunitySecurity communitySecurity;

    private Community communityA;
    private Community communityB;
    private User creatorA;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();

        creatorA = new User();
        creatorA.setUserId(1L);
        creatorA.setEmail("creator@decisionhub.com");

        User creatorB = new User();
        creatorB.setUserId(2L);
        creatorB.setEmail("other@decisionhub.com");

        communityA = new Community();
        communityA.setCommunityId(10L);
        communityA.setCommunityName("Community A");
        communityA.setCreatedBy(creatorA);

        communityB = new Community();
        communityB.setCommunityId(20L);
        communityB.setCommunityName("Community B");
        communityB.setCreatedBy(creatorB);
    }

    private Authentication auth(String email, String role) {
        return new UsernamePasswordAuthenticationToken(
                email, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    }

    @Test
    @DisplayName("Community creator with global USER role automatically has moderation access")
    void canModerate_creatorWithUserRole_returnsTrue() {
        when(communityRepository.findById(10L)).thenReturn(Optional.of(communityA));

        boolean allowed = communitySecurity.canModerate(10L, auth("creator@decisionhub.com", "USER"));

        assertTrue(allowed);
    }

    @Test
    @DisplayName("Assigned community MODERATOR can moderate their own community")
    void canModerate_assignedModerator_returnsTrue() {
        when(communityRepository.findById(10L)).thenReturn(Optional.of(communityA));
        when(communityMemberRepository.existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndRoleAndStatus(
                10L, "mod@decisionhub.com", CommunityRole.MODERATOR, MembershipStatus.APPROVED))
                .thenReturn(true);

        assertTrue(communitySecurity.canModerate(10L, auth("mod@decisionhub.com", "USER")));
    }

    @Test
    @DisplayName("Moderator from Community A cannot moderate Community B")
    void canModerate_crossCommunityModerator_returnsFalse() {
        when(communityRepository.findById(20L)).thenReturn(Optional.of(communityB));
        when(communityMemberRepository.existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndRoleAndStatus(
                20L, "creator@decisionhub.com", CommunityRole.MODERATOR, MembershipStatus.APPROVED))
                .thenReturn(false);

        Authentication creatorAuth = auth("creator@decisionhub.com", "USER");
        assertFalse(communitySecurity.canModerate(20L, creatorAuth));

        SecurityContextHolder.getContext().setAuthentication(creatorAuth);
        assertThrows(AccessDeniedException.class,
                () -> communitySecurity.requireModeratorOrAdmin(20L));
    }

    @Test
    @DisplayName("Normal USER cannot moderate any community")
    void canModerate_normalUser_returnsFalse() {
        when(communityRepository.findById(10L)).thenReturn(Optional.of(communityA));
        when(communityMemberRepository.existsByCommunity_CommunityIdAndUser_EmailIgnoreCaseAndRoleAndStatus(
                10L, "bob@decisionhub.com", CommunityRole.MODERATOR, MembershipStatus.APPROVED))
                .thenReturn(false);

        assertFalse(communitySecurity.canModerate(10L, auth("bob@decisionhub.com", "USER")));
    }

    @Test
    @DisplayName("ADMIN has global moderation authority across communities")
    void canModerate_admin_returnsTrueGlobally() {
        when(communityRepository.findById(20L)).thenReturn(Optional.of(communityB));

        assertTrue(communitySecurity.canModerate(20L, auth("admin@decisionhub.com", "ADMIN")));
    }

    @Test
    @DisplayName("Missing community throws ResourceNotFoundException before authorization check")
    void canModerate_missingCommunity_throwsNotFound() {
        when(communityRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> communitySecurity.canModerate(999L, auth("admin@decisionhub.com", "ADMIN")));
    }
}
